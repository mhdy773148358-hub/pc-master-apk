package com.pcmaster.simulator

import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.MediaRecorder
import android.media.MediaScannerConnection
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.ParcelFileDescriptor
import android.provider.MediaStore
import android.view.WindowManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class ScreenRecordingOutput(
    val uri: String,
    val fileName: String,
    val mimeType: String,
    val sizeBytes: Long,
    val durationSec: Int,
    val recordAudio: Boolean
)

class ScreenRecordService : Service() {

    companion object {
        const val ACTION_START = "com.pcmaster.simulator.action.START_RECORD"
        const val ACTION_PAUSE = "com.pcmaster.simulator.action.PAUSE_RECORD"
        const val ACTION_RESUME = "com.pcmaster.simulator.action.RESUME_RECORD"
        const val ACTION_STOP = "com.pcmaster.simulator.action.STOP_RECORD"

        const val EXTRA_RESULT_CODE = "resultCode"
        const val EXTRA_DATA = "data"
        const val EXTRA_RECORD_AUDIO = "recordAudio"

        private const val CHANNEL_ID = "pc_master_screen_record_channel"
        private const val NOTIFICATION_ID = 4091

        @Volatile
        var isRecording: Boolean = false
            private set

        @Volatile
        var isPaused: Boolean = false
            private set

        @Volatile
        private var startElapsedMs: Long = 0L

        @Volatile
        private var pauseStartedMs: Long = 0L

        @Volatile
        private var pausedAccumMs: Long = 0L

        fun getElapsedSeconds(): Int {
            if (!isRecording || startElapsedMs <= 0L) return 0
            val now = if (isPaused && pauseStartedMs > 0L) pauseStartedMs else System.currentTimeMillis()
            val activeMs = (now - startElapsedMs - pausedAccumMs).coerceAtLeast(0L)
            return (activeMs / 1000L).toInt()
        }

        var onCompletedListener: ((ScreenRecordingOutput?) -> Unit)? = null
        var onErrorListener: ((String) -> Unit)? = null
    }

    private var mediaProjection: MediaProjection? = null
    private var virtualDisplay: VirtualDisplay? = null
    private var mediaRecorder: MediaRecorder? = null
    private var outputPfd: ParcelFileDescriptor? = null
    private var outputUri: Uri? = null
    private var legacyFile: File? = null
    private var currentFileName: String = ""
    private var currentWithAudio: Boolean = false
    private val mainHandler = Handler(Looper.getMainLooper())

    private val projectionCallback = object : MediaProjection.Callback() {
        override fun onStop() {
            mainHandler.post {
                val output = finishRecordingInternal()
                onCompletedListener?.invoke(output)
                onCompletedListener = null
                stopSelf()
            }
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_START -> {
                val resultCode = intent.getIntExtra(EXTRA_RESULT_CODE, Activity.RESULT_CANCELED)
                val data = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    intent.getParcelableExtra(EXTRA_DATA, Intent::class.java)
                } else {
                    @Suppress("DEPRECATION")
                    intent.getParcelableExtra(EXTRA_DATA)
                }
                val wantAudio = intent.getBooleanExtra(EXTRA_RECORD_AUDIO, true)

                startAsForegroundService()

                if (resultCode != Activity.RESULT_OK || data == null) {
                    notifyError("Missing MediaProjection consent data")
                    stopSelf()
                    return START_NOT_STICKY
                }

                startScreenRecording(resultCode, data, wantAudio)
            }

            ACTION_PAUSE -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && isRecording && !isPaused) {
                    try {
                        mediaRecorder?.pause()
                        isPaused = true
                        pauseStartedMs = System.currentTimeMillis()
                    } catch (_: Exception) {
                    }
                }
            }

            ACTION_RESUME -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && isRecording && isPaused) {
                    try {
                        mediaRecorder?.resume()
                        if (pauseStartedMs > 0L) {
                            pausedAccumMs += (System.currentTimeMillis() - pauseStartedMs).coerceAtLeast(0L)
                        }
                        pauseStartedMs = 0L
                        isPaused = false
                    } catch (_: Exception) {
                    }
                }
            }

            ACTION_STOP -> {
                val output = finishRecordingInternal()
                val cb = onCompletedListener
                onCompletedListener = null
                mainHandler.post { cb?.invoke(output) }
                stopSelf()
            }
        }
        return START_NOT_STICKY
    }

    private fun startAsForegroundService() {
        createNotificationChannel()
        val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
        val pendingFlags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }
        val contentIntent = launchIntent?.let {
            PendingIntent.getActivity(this, 0, it, pendingFlags)
        }

        val notification: Notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("PC MASTER · Screen Recording")
            .setContentText("Recording full screen and audio")
            .setSmallIcon(android.R.drawable.presence_video_online)
            .setOngoing(true)
            .setContentIntent(contentIntent)
            .build()

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
            )
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "PC MASTER Screen Recorder",
                NotificationManager.IMPORTANCE_LOW
            )
            val manager = getSystemService(NotificationManager::class.java)
            manager?.createNotificationChannel(channel)
        }
    }

    private fun computeCaptureMetrics(): Triple<Int, Int, Int> {
        val densityDpi = resources.displayMetrics.densityDpi
        val rawW: Int
        val rawH: Int

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val wm = getSystemService(Context.WINDOW_SERVICE) as WindowManager
            val bounds = wm.currentWindowMetrics.bounds
            rawW = bounds.width().coerceAtLeast(480)
            rawH = bounds.height().coerceAtLeast(480)
        } else {
            rawW = resources.displayMetrics.widthPixels.coerceAtLeast(480)
            rawH = resources.displayMetrics.heightPixels.coerceAtLeast(480)
        }

        val maxSide = maxOf(rawW, rawH)
        val scale = if (maxSide > 1280) 1280.0 / maxSide else 1.0
        // Hardware H264 encoders require even pixel dimensions
        val targetW = (((rawW * scale).toInt() / 2) * 2).coerceAtLeast(360)
        val targetH = (((rawH * scale).toInt() / 2) * 2).coerceAtLeast(360)
        return Triple(targetW, targetH, densityDpi)
    }

    private fun startScreenRecording(resultCode: Int, data: Intent, wantAudio: Boolean) {
        try {
            val projectionManager =
                getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
            val projection = projectionManager.getMediaProjection(resultCode, data)
            mediaProjection = projection
            projection?.registerCallback(projectionCallback, mainHandler)

            val hasAudioPerm = ContextCompat.checkSelfPermission(
                this,
                android.Manifest.permission.RECORD_AUDIO
            ) == PackageManager.PERMISSION_GRANTED
            currentWithAudio = wantAudio && hasAudioPerm

            val (width, height, dpi) = computeCaptureMetrics()
            val stamp = SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(Date())
            currentFileName = "PC_MASTER_$stamp.mp4"

            val recorder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                MediaRecorder(this)
            } else {
                @Suppress("DEPRECATION")
                MediaRecorder()
            }

            if (currentWithAudio) {
                recorder.setAudioSource(MediaRecorder.AudioSource.MIC)
            }
            recorder.setVideoSource(MediaRecorder.VideoSource.SURFACE)
            recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
            recorder.setVideoEncoder(MediaRecorder.VideoEncoder.H264)
            if (currentWithAudio) {
                recorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
                recorder.setAudioEncodingBitRate(128_000)
                recorder.setAudioSamplingRate(44_100)
            }
            recorder.setVideoSize(width, height)
            recorder.setVideoFrameRate(30)
            recorder.setVideoEncodingBitRate(6_000_000)

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val values = ContentValues().apply {
                    put(MediaStore.Video.Media.DISPLAY_NAME, currentFileName)
                    put(MediaStore.Video.Media.MIME_TYPE, "video/mp4")
                    put(
                        MediaStore.Video.Media.RELATIVE_PATH,
                        "${Environment.DIRECTORY_MOVIES}/PC MASTER"
                    )
                    put(MediaStore.Video.Media.IS_PENDING, 1)
                }
                val uri = contentResolver.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, values)
                    ?: throw IllegalStateException("Failed to create MediaStore video entry")
                outputUri = uri
                val pfd = contentResolver.openFileDescriptor(uri, "w")
                    ?: throw IllegalStateException("Failed to open MediaStore descriptor")
                outputPfd = pfd
                recorder.setOutputFile(pfd.fileDescriptor)
            } else {
                @Suppress("DEPRECATION")
                val moviesDir = File(
                    Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_MOVIES),
                    "PC MASTER"
                )
                if (!moviesDir.exists()) moviesDir.mkdirs()
                val file = File(moviesDir, currentFileName)
                legacyFile = file
                outputUri = Uri.fromFile(file)
                recorder.setOutputFile(file.absolutePath)
            }

            recorder.prepare()
            mediaRecorder = recorder

            virtualDisplay = projection?.createVirtualDisplay(
                "PCMasterScreenCapture",
                width,
                height,
                dpi,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
                recorder.surface,
                null,
                mainHandler
            )

            recorder.start()
            isRecording = true
            isPaused = false
            pausedAccumMs = 0L
            pauseStartedMs = 0L
            startElapsedMs = System.currentTimeMillis()
        } catch (ex: Exception) {
            finishRecordingInternal()
            notifyError(ex.message ?: "Failed to start native screen recording")
            stopSelf()
        }
    }

    private fun finishRecordingInternal(): ScreenRecordingOutput? {
        if (!isRecording && mediaRecorder == null && mediaProjection == null) {
            return null
        }

        val durationSec = getElapsedSeconds()
        isRecording = false
        isPaused = false
        startElapsedMs = 0L
        pauseStartedMs = 0L
        pausedAccumMs = 0L

        try {
            mediaRecorder?.stop()
        } catch (_: RuntimeException) {
            // Stop can throw if recording was shorter than 1 keyframe
        }
        try {
            mediaRecorder?.reset()
            mediaRecorder?.release()
        } catch (_: Exception) {
        }
        mediaRecorder = null

        try {
            virtualDisplay?.release()
        } catch (_: Exception) {
        }
        virtualDisplay = null

        try {
            outputPfd?.close()
        } catch (_: Exception) {
        }
        outputPfd = null

        try {
            mediaProjection?.unregisterCallback(projectionCallback)
            mediaProjection?.stop()
        } catch (_: Exception) {
        }
        mediaProjection = null

        var resolvedSize = 0L
        val finalUri = outputUri
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && finalUri != null) {
            try {
                val publish = ContentValues().apply {
                    put(MediaStore.Video.Media.IS_PENDING, 0)
                }
                contentResolver.update(finalUri, publish, null, null)
                contentResolver.query(
                    finalUri,
                    arrayOf(MediaStore.Video.Media.SIZE),
                    null,
                    null,
                    null
                )?.use { cursor ->
                    if (cursor.moveToFirst()) {
                        resolvedSize = cursor.getLong(0)
                    }
                }
            } catch (_: Exception) {
            }
        } else if (legacyFile != null) {
            val file = legacyFile!!
            resolvedSize = file.length()
            MediaScannerConnection.scanFile(
                this,
                arrayOf(file.absolutePath),
                arrayOf("video/mp4"),
                null
            )
        }

        val result = finalUri?.let {
            ScreenRecordingOutput(
                uri = it.toString(),
                fileName = currentFileName,
                mimeType = "video/mp4",
                sizeBytes = resolvedSize,
                durationSec = durationSec,
                recordAudio = currentWithAudio
            )
        }

        outputUri = null
        legacyFile = null
        return result
    }

    private fun notifyError(msg: String) {
        val cb = onErrorListener
        onErrorListener = null
        mainHandler.post { cb?.invoke(msg) }
    }

    override fun onDestroy() {
        finishRecordingInternal()
        super.onDestroy()
    }
}
