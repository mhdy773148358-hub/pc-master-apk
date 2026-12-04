import 'dotenv/config';
import http from 'http';
import express from 'express';
import path from 'path';
import fs from 'fs/promises';
import os from 'os';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import { ZipArchive } from 'archiver';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  extractBearerToken,
  isTrustedGitHubUrl,
  isValidGitHubSegment,
  parseGitHubRepoInput,
  redactSecret,
} from './src/core/GitHubBuildHelpers';

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const aiClient = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

interface TutorRequestBody {
  question?: string;
  lang?: 'ar' | 'en';
  contextSnapshot?: {
    powerPhase?: string;
    batteryLevel?: number;
    chargerConnected?: boolean;
    usbConnected?: boolean;
    externalMouseConnected?: boolean;
    wifiConnected?: boolean;
    activeApp?: string | null;
    currentFolder?: string | null;
    activeLevelId?: number;
    activeLevelTitle?: string;
    activeMissionHint?: string;
    recentAction?: string;
  };
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
}

interface SearchResultItem {
  title: string;
  url: string;
  snippet: string;
}

type MirrorRole = 'viewer' | 'host' | 'agent';

interface MirrorRoom {
  viewers: Set<WebSocket>;
  hosts: Set<WebSocket>;
  agents: Set<WebSocket>;
}

function safeSend(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function buildWindowsCompanionScript(wsUrl: string): string {
  const escapedWsUrl = wsUrl.replace(/'/g, "''");
  return `# PC MASTER - Real Windows PC Mouse & Keyboard Remote Agent
# Run on Windows 10/11 PowerShell:
#   powershell -ExecutionPolicy Bypass -File .\\pcmaster-agent.ps1

Add-Type -AssemblyName System.Windows.Forms
Add-Type @"
using System;
using System.Runtime.InteropServices;

public static class PcMasterNative {
  [DllImport("user32.dll")]
  public static extern bool SetCursorPos(int X, int Y);

  [DllImport("user32.dll")]
  public static extern void mouse_event(int dwFlags, int dx, int dy, int dwData, int dwExtraInfo);

  public const int LEFTDOWN = 0x02;
  public const int LEFTUP = 0x04;
  public const int RIGHTDOWN = 0x08;
  public const int RIGHTUP = 0x10;
  public const int WHEEL = 0x0800;
}
"@

$wsUri = [Uri]'${escapedWsUrl}'
$client = New-Object System.Net.WebSockets.ClientWebSocket
$cts = New-Object System.Threading.CancellationTokenSource

Write-Host "Connecting PC MASTER Windows Agent to $wsUri ..."
$client.ConnectAsync($wsUri, $cts.Token).Wait()
Write-Host "Connected! Your Windows desktop cursor & keyboard are now linked to PC MASTER."

$screenW = [System.Windows.Forms.SystemInformation]::VirtualScreen.Width
$screenH = [System.Windows.Forms.SystemInformation]::VirtualScreen.Height
$screenX = [System.Windows.Forms.SystemInformation]::VirtualScreen.Left
$screenY = [System.Windows.Forms.SystemInformation]::VirtualScreen.Top

$buffer = New-Object byte[] 16384
while ($client.State -eq [System.Net.WebSockets.WebSocketState]::Open) {
  $segment = New-Object System.ArraySegment[byte] -ArgumentList @(,$buffer)
  $res = $client.ReceiveAsync($segment, $cts.Token).Result
  if ($res.MessageType -eq [System.Net.WebSockets.WebSocketMessageType]::Close) {
    break
  }
  $json = [System.Text.Encoding]::UTF8.GetString($buffer, 0, $res.Count)
  try {
    $msg = $json | ConvertFrom-Json
    if ($msg.type -eq "input") {
      if ($null -ne $msg.nx -and $null -ne $msg.ny) {
        $px = [int]($screenX + [Math]::Max(0, [Math]::Min(1, [double]$msg.nx)) * $screenW)
        $py = [int]($screenY + [Math]::Max(0, [Math]::Min(1, [double]$msg.ny)) * $screenH)
        [PcMasterNative]::SetCursorPos($px, $py) | Out-Null
      }
      switch ($msg.action) {
        "move" { }
        "down" { [PcMasterNative]::mouse_event([PcMasterNative]::LEFTDOWN, 0, 0, 0, 0) }
        "up" { [PcMasterNative]::mouse_event([PcMasterNative]::LEFTUP, 0, 0, 0, 0) }
        "click" {
          [PcMasterNative]::mouse_event([PcMasterNative]::LEFTDOWN, 0, 0, 0, 0)
          [PcMasterNative]::mouse_event([PcMasterNative]::LEFTUP, 0, 0, 0, 0)
        }
        "dblclick" {
          [PcMasterNative]::mouse_event([PcMasterNative]::LEFTDOWN, 0, 0, 0, 0)
          [PcMasterNative]::mouse_event([PcMasterNative]::LEFTUP, 0, 0, 0, 0)
          Start-Sleep -Milliseconds 60
          [PcMasterNative]::mouse_event([PcMasterNative]::LEFTDOWN, 0, 0, 0, 0)
          [PcMasterNative]::mouse_event([PcMasterNative]::LEFTUP, 0, 0, 0, 0)
        }
        "rightclick" {
          [PcMasterNative]::mouse_event([PcMasterNative]::RIGHTDOWN, 0, 0, 0, 0)
          [PcMasterNative]::mouse_event([PcMasterNative]::RIGHTUP, 0, 0, 0, 0)
        }
        "scroll" {
          $delta = [int](-1 * [double]$msg.deltaY)
          [PcMasterNative]::mouse_event([PcMasterNative]::WHEEL, 0, 0, $delta, 0)
        }
        "text" {
          if ($msg.text) {
            $safeText = ([string]$msg.text) -replace '([+^%~(){}\[\]])', '{$1}'
            [System.Windows.Forms.SendKeys]::SendWait($safeText)
          }
        }
        "key" {
          if ($msg.key) {
            [System.Windows.Forms.SendKeys]::SendWait([string]$msg.key)
          }
        }
      }
    }
  } catch {
    # Ignore malformed packet
  }
}
`;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post('/api/ai/tutor', async (req, res) => {
    const body = (req.body || {}) as TutorRequestBody;
    const question = (body.question || '').trim();
    const lang = body.lang === 'en' ? 'en' : 'ar';

    if (!question) {
      return res.status(400).json({ error: 'Question is required.' });
    }

    if (!aiClient) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY_NOT_CONFIGURED',
        message:
          lang === 'ar'
            ? 'مفتاح Gemini API غير متاح حالياً؛ يعمل المساعد بالوضع المحلي دون إنترنت.'
            : 'Gemini API key is not configured; using offline tutor mode.',
      });
    }

    try {
      const ctx = body.contextSnapshot || {};
      const systemInstruction =
        lang === 'ar'
          ? `أنت "PC MASTER AI"، المساعد التعليمي الذكي داخل محاكي اللابتوب ونظام التشغيل PC MASTER.
مهمتك مساعدة المبتدئين في تعلم استخدام الكمبيوتر خطوة بخطوة باللغة العربية الواضحة والمشجعة.
القواعد الصارمة:
1. اشرح أي زر أو منفذ أو برنامج ببساطة ودقة.
2. أعطِ تلميحات عملية واضحة دون تنفيذ المهمة نيابة عن المتعلم.
3. اعتمد على حالة المحاكي الحالية عند الإجابة (مثلاً: مرحلة الطاقة، البطارية، الشاحن، البرنامج المفتوح، المجلد الحالي، الدرس الحالي).
4. اجعل إجابتك مركزة ومباشرة (2 إلى 5 جمل قصيرة أو خطوات مرقمة مختصرة) وتجنب المقدمات الطويلة.`
          : `You are "PC MASTER AI", the interactive tutor inside the PC MASTER laptop and OS simulator.
Your job is to help beginners learn computer skills step-by-step in clear, encouraging English.
Rules:
1. Explain buttons, ports, shortcuts, and apps simply and accurately.
2. Give practical hints without completing the mission for the learner.
3. Ground every answer in the live simulator context (power phase, battery, charger, open app, current folder, current lesson).
4. Keep responses concise and actionable (2 to 5 short sentences or numbered steps).`;

      const contextSummary = JSON.stringify({
        powerPhase: ctx.powerPhase ?? 'unknown',
        batteryLevel: ctx.batteryLevel ?? 0,
        chargerConnected: Boolean(ctx.chargerConnected),
        usbConnected: Boolean(ctx.usbConnected),
        externalMouseConnected: Boolean(ctx.externalMouseConnected),
        wifiConnected: Boolean(ctx.wifiConnected),
        activeApp: ctx.activeApp ?? 'none',
        currentFolder: ctx.currentFolder ?? 'none',
        activeLevel: ctx.activeLevelId
          ? `${ctx.activeLevelId}: ${ctx.activeLevelTitle || ''}`
          : 'free',
        missionGoal: ctx.activeMissionHint || '',
        recentAction: ctx.recentAction || '',
      });

      const historyText = (body.history || [])
        .slice(-4)
        .map((m) => `${m.role === 'user' ? 'Learner' : 'Tutor'}: ${m.text}`)
        .join('\n');

      const prompt = `Live Simulator State: ${contextSummary}
${historyText ? `Recent Conversation:\n${historyText}\n` : ''}
Learner Question: ${question}`;

      const response = await aiClient.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const reply = (response.text || '').trim();
      if (!reply) {
        return res.status(502).json({ error: 'EMPTY_MODEL_RESPONSE' });
      }

      return res.json({ reply, model: 'gemini-4-hydrogen' });
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string };
      const status = typeof errorObj?.status === 'number' ? errorObj.status : 500;
      return res.status(status >= 400 && status < 600 ? status : 500).json({
        error: 'GEMINI_REQUEST_FAILED',
        message: errorObj?.message || 'Failed to contact Gemini API.',
      });
    }
  });

  // Real Live Internet Search (Edge & Chrome) powered by Gemini Google Search Grounding + live web fallback
  app.post('/api/browser/search', async (req, res) => {
    const body = (req.body || {}) as {
      query?: string;
      lang?: 'ar' | 'en';
      engine?: 'edge' | 'chrome';
    };
    const query = (body.query || '').trim();
    const lang = body.lang === 'en' ? 'en' : 'ar';

    if (!query) {
      return res.status(400).json({ error: 'Search query is required.' });
    }

    if (aiClient) {
      try {
        const prompt =
          lang === 'ar'
            ? `ابحث على الإنترنت بدقة عن: "${query}"
قدّم ملخصاً واضحاً ومنظماً باللغة العربية يتضمن المعلومات المتوفرة والموثوقة عن الموضوع أو الشخص أو الموقع، دون اختلاق معلومات غير موجودة في نتائج البحث.`
            : `Search the live web for: "${query}". Provide a clear, concise summary of verified information from search results without fabricating details.`;

        const response = await aiClient.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            tools: [{ googleSearch: {} }],
          },
        });

        const metadata = response.candidates?.[0]?.groundingMetadata as
          | {
              groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
              webSearchQueries?: string[];
            }
          | undefined;

        const seenUrls = new Set<string>();
        const results: SearchResultItem[] = [];
        for (const chunk of metadata?.groundingChunks || []) {
          const uri = chunk?.web?.uri;
          if (!uri || seenUrls.has(uri)) continue;
          seenUrls.add(uri);
          results.push({
            title: chunk?.web?.title || uri,
            url: uri,
            snippet: '',
          });
        }

        const summary = (response.text || '').trim();
        if (summary || results.length > 0) {
          return res.json({
            query,
            summary,
            results,
            queriesUsed: metadata?.webSearchQueries || [query],
            source: 'google_grounding',
          });
        }
      } catch {
        // Fall through to live public web search fallback
      }
    }

    // Fallback: query Wikipedia & DuckDuckGo APIs server-side (no CORS restrictions)
    try {
      const results: SearchResultItem[] = [];
      let summary = '';

      const wikiLang = /[\u0600-\u06FF]/.test(query) ? 'ar' : lang;
      const wikiRes = await fetch(
        `https://${wikiLang}.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(
          query,
        )}&limit=5&namespace=0&format=json`,
      );
      if (wikiRes.ok) {
        const wikiData = (await wikiRes.json()) as [
          string,
          string[],
          string[],
          string[],
        ];
        const titles = wikiData[1] || [];
        const snippets = wikiData[2] || [];
        const urls = wikiData[3] || [];
        for (let i = 0; i < titles.length; i++) {
          if (urls[i]) {
            results.push({
              title: titles[i],
              url: urls[i],
              snippet: snippets[i] || '',
            });
          }
        }
      }

      const ddgRes = await fetch(
        `https://api.duckduckgo.com/?q=${encodeURIComponent(
          query,
        )}&format=json&no_html=1&skip_disambig=1`,
      );
      if (ddgRes.ok) {
        const ddgData = (await ddgRes.json()) as {
          AbstractText?: string;
          AbstractURL?: string;
          Heading?: string;
          RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
        };
        if (ddgData.AbstractText) {
          summary = ddgData.AbstractText;
        }
        if (ddgData.AbstractURL) {
          results.unshift({
            title: ddgData.Heading || query,
            url: ddgData.AbstractURL,
            snippet: ddgData.AbstractText || '',
          });
        }
        for (const topic of (ddgData.RelatedTopics || []).slice(0, 4)) {
          if (topic.FirstURL && topic.Text) {
            results.push({
              title: topic.Text.slice(0, 80),
              url: topic.FirstURL,
              snippet: topic.Text,
            });
          }
        }
      }

      if (!summary) {
        summary =
          results.length > 0
            ? lang === 'ar'
              ? `تم العثور على ${results.length} نتيجة من الويب حول "${query}". يمكنك فتح أي رابط أدناه أو البحث في Google مباشرة.`
              : `Found ${results.length} web results for "${query}". Open any link below or launch full Google Search.`
            : lang === 'ar'
            ? `لم تعثر المصادر الفورية على مقالات مباشرة لـ "${query}". يمكنك استخدام رابط البحث المباشر في Google أو Bing أدناه.`
            : `No direct summary found for "${query}". Use the direct Google or Bing links below to view live web results.`;
      }

      return res.json({
        query,
        summary,
        results,
        queriesUsed: [query],
        source: 'web_fallback',
      });
    } catch {
      return res.status(502).json({
        error: 'WEB_SEARCH_UNAVAILABLE',
        query,
        summary:
          lang === 'ar'
            ? 'تعذر الوصول إلى محرك البحث حالياً. تأكد من اتصال الجهاز بالإنترنت.'
            : 'Unable to reach live web search right now. Check your device internet connection.',
        results: [],
      });
    }
  });

  // Download full source code archive (.zip) excluding node_modules, dist, .env secrets
  app.get('/api/project/export-zip', (_req, res) => {
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="pc-master-project.zip"',
    );

    const archive = new ZipArchive({ zlib: { level: 9 } });
    archive.on('error', (err: Error) => {
      if (!res.headersSent) {
        res.status(500).json({ error: err.message });
      } else {
        res.end();
      }
    });

    archive.pipe(res);
    archive.glob('**/*', {
      cwd: __dirname,
      dot: true,
      ignore: [
        'node_modules/**',
        'dist/**',
        '.git/**',
        '.aistudio/**',
        'android/.gradle/**',
        'android/**/build/**',
        'android/local.properties',
        '*.jks',
        '*.keystore',
        '.env',
        '.env.local',
        '.env.production',
        '*.log',
      ],
    });
    void archive.finalize();
  });

  // Stream ready signed Android APK if present inside android/pc-master-ready.apk
  app.get('/api/project/download-apk', async (_req, res) => {
    const androidBase = path.resolve(__dirname, 'android');
    const apkPath = path.resolve(androidBase, 'pc-master-ready.apk');
    if (!apkPath.startsWith(androidBase + path.sep)) {
      return res.status(400).json({ error: 'INVALID_APK_PATH' });
    }
    try {
      const stat = await fs.stat(apkPath);
      if (!stat.isFile()) {
        return res.status(404).json({ error: 'APK_NOT_BUILT' });
      }
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="pc-master-ready.apk"',
      );
      res.setHeader('Content-Length', String(stat.size));
      return res.sendFile(apkPath);
    } catch {
      return res.status(404).json({
        error: 'APK_NOT_BUILT',
        message: 'APK file is not present locally; use the GitHub Release link.',
      });
    }
  });

  // Push current codebase to user's GitHub repository via ephemeral Bearer token and trigger GitHub Actions APK build
  app.post('/api/github/push-and-build', async (req, res) => {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      return res.status(401).json({
        error: 'GITHUB_TOKEN_REQUIRED',
        message: 'GitHub Personal Access Token is required in Authorization header.',
      });
    }

    const body = (req.body || {}) as {
      repoInput?: string;
      createIfMissing?: boolean;
      isPrivate?: boolean;
      lang?: 'ar' | 'en';
    };
    const lang = body.lang === 'en' ? 'en' : 'ar';
    const parsedRepo = parseGitHubRepoInput(String(body.repoInput || ''));
    if (!parsedRepo) {
      return res.status(400).json({
        error: 'INVALID_REPO_NAME',
        message:
          lang === 'ar'
            ? 'اسم المستودع غير صالح. استخدم الصيغة: username/repo أو اسم مستودع صالح.'
            : 'Invalid repository name. Use username/repo or a valid repository slug.',
      });
    }

    const ghHeaders = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'PC-MASTER-APK-Builder',
    };

    let tmpAskpassDir: string | null = null;
    try {
      const userRes = await fetch('https://api.github.com/user', { headers: ghHeaders });
      if (!userRes.ok) {
        return res.status(401).json({
          error: 'GITHUB_AUTH_FAILED',
          message:
            lang === 'ar'
              ? 'تعذر التحقق من رمز GitHub Token. تأكد من صلاحيته وشموله لصلاحيتي repo و workflow.'
              : 'GitHub token authentication failed. Verify token validity and repo/workflow permissions.',
        });
      }

      const userJson = (await userRes.json()) as { login?: string };
      const authLogin = (userJson.login || '').trim();
      if (!isValidGitHubSegment(authLogin)) {
        return res.status(502).json({
          error: 'INVALID_GITHUB_USER',
          message: 'Unable to resolve authenticated GitHub username.',
        });
      }

      const owner = parsedRepo.owner || authLogin;
      const repo = parsedRepo.repo;

      const repoRes = await fetch(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
        { headers: ghHeaders },
      );

      if (repoRes.status === 404) {
        if (body.createIfMissing === false) {
          return res.status(404).json({
            error: 'REPO_NOT_FOUND',
            message:
              lang === 'ar'
                ? `المستودع ${owner}/${repo} غير موجود. فعّل خيار إنشاء المستودع تلقائياً أو أنشئه أولاً.`
                : `Repository ${owner}/${repo} not found.`,
          });
        }
        if (owner.toLowerCase() !== authLogin.toLowerCase()) {
          return res.status(400).json({
            error: 'CROSS_OWNER_CREATE_NOT_SUPPORTED',
            message:
              lang === 'ar'
                ? `يمكن الإنشاء التلقائي فقط تحت حسابك (${authLogin}).`
                : `Auto-creation is only supported under your account (${authLogin}).`,
          });
        }

        const createRes = await fetch('https://api.github.com/user/repos', {
          method: 'POST',
          headers: { ...ghHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: repo,
            description: 'PC MASTER Interactive Laptop Simulator & Android APK',
            private: Boolean(body.isPrivate),
            auto_init: false,
          }),
        });

        if (!createRes.ok) {
          const errPayload = (await createRes.json().catch(() => ({}))) as { message?: string };
          const isFineGrainedPermErr =
            createRes.status === 403 && /personal access token/i.test(errPayload.message || '');
          return res.status(createRes.status >= 400 ? createRes.status : 500).json({
            error: 'REPO_CREATE_FAILED',
            message: isFineGrainedPermErr
              ? lang === 'ar'
                ? 'الرمز المُدخل لا يملك صلاحية إنشاء المستودعات أو رفع ملفات البناء (403). أنشئ Classic Token بصلاحيتي repo و workflow من رابط «إنشاء رمز جديد» وأعد المحاولة.'
                : 'This token lacks permissions to create repositories or push workflows (403). Generate a Classic Token with repo and workflow scopes and retry.'
              : errPayload.message ||
                (lang === 'ar'
                  ? 'فشل إنشاء المستودع. تأكد من وجود صلاحية repo في الرمز.'
                  : 'Failed to create repository. Ensure token includes repo scope.'),
          });
        }
      } else if (!repoRes.ok) {
        return res.status(repoRes.status).json({
          error: 'REPO_ACCESS_FAILED',
          message:
            lang === 'ar'
              ? 'تعذر الوصول إلى المستودع على GitHub.'
              : 'Unable to access the target GitHub repository.',
        });
      }

      const gitSafeArgs = ['-c', `safe.directory=${__dirname}`];
      let hasGitDir = false;
      try {
        await fs.access(path.join(__dirname, '.git'));
        hasGitDir = true;
      } catch {
        hasGitDir = false;
      }

      if (!hasGitDir) {
        await execFileAsync('git', [...gitSafeArgs, 'init', '-b', 'main'], { cwd: __dirname });
      }
      await execFileAsync(
        'git',
        [...gitSafeArgs, 'config', 'user.name', 'PC MASTER Builder'],
        { cwd: __dirname },
      );
      await execFileAsync(
        'git',
        [...gitSafeArgs, 'config', 'user.email', 'builder@pcmaster.local'],
        { cwd: __dirname },
      );
      await execFileAsync('git', [...gitSafeArgs, 'add', '-A'], { cwd: __dirname });

      const { stdout: statusOut } = await execFileAsync(
        'git',
        [...gitSafeArgs, 'status', '--porcelain'],
        { cwd: __dirname },
      );
      if (statusOut.trim().length > 0) {
        await execFileAsync(
          'git',
          [...gitSafeArgs, 'commit', '-m', 'PC MASTER Android APK build'],
          { cwd: __dirname },
        );
      }

      tmpAskpassDir = await fs.mkdtemp(path.join(os.tmpdir(), 'pcm-askpass-'));
      const askpassPath = path.join(tmpAskpassDir, 'askpass.sh');
      await fs.writeFile(
        askpassPath,
        '#!/bin/sh\ncase "$1" in\n  *Username*) printf "%s\\n" "$PCM_GH_USER" ;;\n  *) printf "%s\\n" "$PCM_GH_TOKEN" ;;\nesac\n',
        { mode: 0o700 },
      );

      const remoteUrl = `https://github.com/${owner}/${repo}.git`;
      await execFileAsync(
        'git',
        [...gitSafeArgs, 'push', '--force', remoteUrl, 'HEAD:refs/heads/main'],
        {
          cwd: __dirname,
          timeout: 120_000,
          env: {
            ...process.env,
            GIT_ASKPASS: askpassPath,
            GIT_TERMINAL_PROMPT: '0',
            PCM_GH_USER: 'x-access-token',
            PCM_GH_TOKEN: token,
          },
        },
      );

      return res.json({
        ok: true,
        owner,
        repo,
        repoUrl: `https://github.com/${owner}/${repo}`,
        actionsUrl: `https://github.com/${owner}/${repo}/actions`,
      });
    } catch (err: unknown) {
      const errObj = err as { stderr?: string; message?: string };
      const rawMsg = redactSecret(errObj?.stderr || errObj?.message || 'GitHub push failed', token);
      const isWorkflowPermErr =
        /workflow|refusing to allow an OAuth App|Permission.*denied|403/i.test(rawMsg);
      return res.status(isWorkflowPermErr ? 403 : 500).json({
        error: isWorkflowPermErr ? 'WORKFLOW_SCOPE_REQUIRED' : 'GITHUB_PUSH_FAILED',
        message: isWorkflowPermErr
          ? lang === 'ar'
            ? 'رفض GitHub رفع ملف البناء التلقائي لأن الرمز ينقصه إذن workflow. أنشئ Classic Token بصلاحيتي repo و workflow.'
            : 'GitHub rejected workflow upload because the token lacks the "workflow" scope. Enable both repo and workflow permissions.'
          : rawMsg.slice(0, 320),
      });
    } finally {
      if (tmpAskpassDir) {
        await fs.rm(tmpAskpassDir, { recursive: true, force: true }).catch(() => {});
      }
    }
  });

  // Poll latest GitHub Actions workflow run and Release signed APK asset URL
  app.get('/api/github/build-status', async (req, res) => {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      return res.status(401).json({ error: 'GITHUB_TOKEN_REQUIRED' });
    }

    const owner = String(req.query.owner || '').trim();
    const repo = String(req.query.repo || '').trim();
    if (!isValidGitHubSegment(owner) || !isValidGitHubSegment(repo)) {
      return res.status(400).json({ error: 'INVALID_REPO_PARAMS' });
    }

    const ghHeaders = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'PC-MASTER-APK-Builder',
    };

    try {
      const baseRepoApi = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
      const [runsRes, releasesRes] = await Promise.all([
        fetch(`${baseRepoApi}/actions/runs?per_page=5`, { headers: ghHeaders }),
        fetch(`${baseRepoApi}/releases?per_page=3`, { headers: ghHeaders }),
      ]);

      if (!runsRes.ok) {
        return res.status(runsRes.status).json({ error: 'ACTIONS_QUERY_FAILED' });
      }

      const runsJson = (await runsRes.json()) as {
        workflow_runs?: Array<{
          id: number;
          name?: string;
          status?: string;
          conclusion?: string | null;
          html_url?: string;
          run_number?: number;
          updated_at?: string;
          created_at?: string;
        }>;
      };

      const runs = runsJson.workflow_runs || [];
      const latestRun =
        runs.find((r) => /android|apk/i.test(r.name || '')) || runs[0] || null;

      let releaseTag: string | null = null;
      let releasePageUrl: string | null = null;
      let apkDownloadUrl: string | null = null;
      let apkName: string | null = null;
      let apkSizeBytes: number | null = null;

      if (releasesRes.ok) {
        const releasesJson = (await releasesRes.json()) as Array<{
          tag_name?: string;
          html_url?: string;
          assets?: Array<{
            name?: string;
            size?: number;
            browser_download_url?: string;
          }>;
        }>;

        for (const rel of releasesJson) {
          const apkAsset = (rel.assets || []).find(
            (a) => typeof a.name === 'string' && a.name.toLowerCase().endsWith('.apk'),
          );
          if (
            apkAsset &&
            apkAsset.browser_download_url &&
            isTrustedGitHubUrl(apkAsset.browser_download_url)
          ) {
            releaseTag = rel.tag_name || null;
            releasePageUrl =
              rel.html_url && isTrustedGitHubUrl(rel.html_url) ? rel.html_url : null;
            apkDownloadUrl = apkAsset.browser_download_url;
            apkName = apkAsset.name || 'pc-master-ready.apk';
            apkSizeBytes = typeof apkAsset.size === 'number' ? apkAsset.size : null;
            break;
          }
        }
      }

      return res.json({
        runStatus: latestRun?.status || 'waiting',
        runConclusion: latestRun?.conclusion || null,
        runNumber: latestRun?.run_number || null,
        runUrl:
          latestRun?.html_url && isTrustedGitHubUrl(latestRun.html_url)
            ? latestRun.html_url
            : `https://github.com/${owner}/${repo}/actions`,
        updatedAt: latestRun?.updated_at || latestRun?.created_at || null,
        releaseTag,
        releasePageUrl,
        apkDownloadUrl,
        apkName,
        apkSizeBytes,
      });
    } catch {
      return res.status(502).json({ error: 'GITHUB_STATUS_ERROR' });
    }
  });

  // Downloadable Windows Companion Script (.ps1) for real PC mouse/keyboard control
  app.get('/api/pc-mirror/agent-script', (req, res) => {
    const session = String(req.query.session || 'DEMO01')
      .replace(/[^A-Za-z0-9_-]/g, '')
      .slice(0, 24);
    const protoHeader = String(req.headers['x-forwarded-proto'] || req.protocol || 'http');
    const wsProto = protoHeader.includes('https') ? 'wss' : 'ws';
    const host = req.get('host') || `localhost:${PORT}`;
    const wsUrl = `${wsProto}://${host}/ws/pc-mirror?session=${encodeURIComponent(
      session,
    )}&role=agent`;

    const script = buildWindowsCompanionScript(wsUrl);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="pcmaster-agent-${session}.ps1"`,
    );
    res.send(script);
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws/pc-mirror' });
  const rooms = new Map<string, MirrorRoom>();

  const getRoom = (sessionId: string): MirrorRoom => {
    let room = rooms.get(sessionId);
    if (!room) {
      room = {
        viewers: new Set(),
        hosts: new Set(),
        agents: new Set(),
      };
      rooms.set(sessionId, room);
    }
    return room;
  };

  const broadcastPresence = (sessionId: string) => {
    const room = rooms.get(sessionId);
    if (!room) return;
    const payload = {
      type: 'presence',
      session: sessionId,
      viewerCount: room.viewers.size,
      hostCount: room.hosts.size,
      agentCount: room.agents.size,
    };
    room.viewers.forEach((ws) => safeSend(ws, payload));
    room.hosts.forEach((ws) => safeSend(ws, payload));
    room.agents.forEach((ws) => safeSend(ws, payload));
    if (
      room.viewers.size === 0 &&
      room.hosts.size === 0 &&
      room.agents.size === 0
    ) {
      rooms.delete(sessionId);
    }
  };

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '/ws/pc-mirror', `http://localhost:${PORT}`);
    const sessionId = (url.searchParams.get('session') || 'DEFAULT')
      .replace(/[^A-Za-z0-9_-]/g, '')
      .slice(0, 24);
    const roleParam = url.searchParams.get('role');
    const role: MirrorRole =
      roleParam === 'host' || roleParam === 'agent' ? roleParam : 'viewer';

    const room = getRoom(sessionId);
    if (role === 'viewer') room.viewers.add(ws);
    else if (role === 'host') room.hosts.add(ws);
    else room.agents.add(ws);

    broadcastPresence(sessionId);

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as { type?: string };
        if (!msg || typeof msg !== 'object') return;

        if (msg.type === 'ping') {
          safeSend(ws, { type: 'pong' });
          return;
        }

        if (msg.type === 'input' && role === 'viewer') {
          room.agents.forEach((agentWs) => safeSend(agentWs, msg));
          return;
        }

        // WebRTC signaling relay between host and viewer
        if (
          msg.type === 'offer' ||
          msg.type === 'answer' ||
          msg.type === 'ice-candidate' ||
          msg.type === 'request-offer'
        ) {
          if (role === 'host') {
            room.viewers.forEach((v) => safeSend(v, msg));
          } else if (role === 'viewer') {
            room.hosts.forEach((h) => safeSend(h, msg));
          }
        }
      } catch {
        // Ignore malformed JSON frames
      }
    });

    ws.on('close', () => {
      room.viewers.delete(ws);
      room.hosts.delete(ws);
      room.agents.delete(ws);
      broadcastPresence(sessionId);
    });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`PC MASTER server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start PC MASTER server:', err);
  process.exit(1);
});
