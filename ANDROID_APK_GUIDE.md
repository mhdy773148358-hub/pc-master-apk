# دليل بناء حزمة Android APK الأصلية ومسجل الشاشة الأصلي (Capacitor Kotlin)

يتضمن هذا المشروع الآن مشروع أندرويد جاهزاً بالكامل في مجلد `android/` مع ملحق Kotlin أصلي مخصص (`NativeScreenRecorder`) يستبدل واجهة المتصفح `getDisplayMedia` بواجهة أندرويد الأصلية `MediaProjectionManager`، ليعمل زر **تسجيل الشاشة الكاملة** بسلاسة مع صوت الميكروفون داخل تطبيق APK على Android 6 حتى Android 15.

---

## 1. كيف يعمل مسجل الشاشة الأصلي للأندرويد في هذا المشروع؟

1. **التوجيه التلقائي من الواجهة (`CapacitorNativeBridge` + `ExternalToolbarModals`)**:
   - عند التشغيل على المتصفح العادي، يستخدم التطبيق `navigator.mediaDevices.getDisplayMedia`.
   - عند التشغيل داخل تطبيق أندرويد المثبت (`Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'`)، يستدعي التطبيق تلقائياً البلجن الأصلي `NativeScreenRecorder.startRecording({ recordAudio })` بدلاً من `getDisplayMedia`.
2. **بلجن Kotlin المخصص (`ScreenRecorderPlugin.kt` + `ScreenRecordService.kt`)**:
   - يتحقق من إذن الميكروفون (`RECORD_AUDIO`) وإذن الإشعارات لأندرويد 13+ (`POST_NOTIFICATIONS`).
   - يطلب موافقة النظام الرسمية عبر `MediaProjectionManager.createScreenCaptureIntent()`.
   - بعد موافقة المستخدم (وفق اشتراطات Android 14+ الصارمة)، يطلق خدمة `ScreenRecordService` بنوع `foregroundServiceType="mediaProjection"` ويسجل الشاشة والصوت عبر `VirtualDisplay` و`MediaRecorder` (بصيغة MP4 H.264/AAC).
   - يحفظ الفيديو في معرض الهاتف (`Movies/PC MASTER`) عبر `MediaStore` ويضيفه تلقائياً إلى مكتبة مشغل الوسائط داخل اللابتوب الافتراضي.

---

## 2. الأذونات المضافة في `android/app/src/main/AndroidManifest.xml`

```xml
<service
    android:name=".ScreenRecordService"
    android:enabled="true"
    android:exported="false"
    android:foregroundServiceType="mediaProjection" />

<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION" />
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
<uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />
<uses-permission android:name="android.permission.READ_MEDIA_VIDEO" />
<uses-permission android:name="android.permission.READ_MEDIA_AUDIO" />
<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />
<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />
```

---

## 3. البناء والتوقيع التلقائي عبر GitHub Actions (أو مباشرة من داخل التطبيق)

المستودع يحتوي الآن على ملف `.github/workflows/build.yml` الجاهز للعمل فوراً، ويمكنك تشغيله مباشرةً من داخل واجهة التطبيق عبر زر **بناء APK / تصدير** -> تبويب **بناء APK (GitHub)** بدون الحاجة لأي أوامر طرفية:

1. أدخل اسم المستودع ورمز GitHub Token (بصلاحيتي `repo` و`workflow`) واضغط **رفع وبناء ملف APK الموقّع الآن**.
2. سيعمل مسار البناء تلقائياً على خادم `ubuntu-latest` مع **Node 20** و**Java 21** و**Android SDK 35** وذاكرة تخزين Gradle لينفذ:
   - `npm install && npm run build && npx cap sync android`
   - `./gradlew assembleRelease`
   - محاذاة APK عبر `zipalign` وتوقيعه والتحقق منه عبر `apksigner` لإنتاج `pc-master-ready.apk` مباشرةً في قسم **Releases** وظهور رابط التحميل المباشر داخل التطبيق.
3. *(اختياري للنشر على Google Play)*: أضف الأسرار التالية في إعدادات مستودع GitHub (`Settings > Secrets and variables > Actions`):
   - `ANDROID_KEYSTORE_BASE64` (محتوى ملف `.jks` مشفراً بـ base64)
   - `ANDROID_KEYSTORE_PASS`
   - `ANDROID_KEY_ALIAS`
   - `ANDROID_KEY_PASS`

---

## 4. البناء المحلي عبر Android Studio

```bash
npm install
npm run build
npx cap sync android
npx cap open android
```

ثم من قائمة Android Studio اختر **Build > Generate Signed Bundle / APK** أو **Build APK(s)**.
