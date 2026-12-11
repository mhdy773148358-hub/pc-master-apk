package com.pcmaster.simulator

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.media.projection.MediaProjectionManager
import android.os.Build
import androidx.activity.result.ActivityResult
import androidx.core.content.ContextCompat
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback

@CapacitorPlugin(
    name = "NativeScreenRecorder",
    permissions = [
        Permission(alias = "audio", strings = [Manifest.permission.RECORD_AUDIO]),
        Permission(alias = "notifications", strings = [Manifest.permission.POST_NOTIFICATIONS])
    ]
)
class ScreenRecorderPlugin : Plugin() {

    private var requestedAudio: Boolean = true

    @PluginMethod
    fun startRecording(call: PluginCall) {
        if (ScreenRecordService.isRecording) {
            val ret = JSObject().apply {
                put("started", true)
                put("recording", true)
                put("recordAudio", requestedAudio)
            }
            call.resolve(ret)
            return
        }

        requestedAudio = call.getBoolean("recordAudio", true) ?: true

        if (requestedAudio && getPermissionState("audio") != PermissionState.GRANTED) {
            requestPermissionForAlias("audio", call, "handleAudioPermissionResult")
            return
        }

        checkNotificationsAndLaunchCapture(call)
    }

    @PermissionCallback
    private fun handleAudioPermissionResult(call: PluginCall) {
        if (getPermissionState("audio") != PermissionState.GRANTED) {
            // Continue smoothly in video-only mode if user declines microphone permission
            requestedAudio = false
        }
        checkNotificationsAndLaunchCapture(call)
    }

    private fun checkNotificationsAndLaunchCapture(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            getPermissionState("notifications") != PermissionState.GRANTED
        ) {
            requestPermissionForAlias("notifications", call, "handleNotificationPermissionResult")
            return
        }
        launchScreenCaptureIntent(call)
    }

    @PermissionCallback
    private fun handleNotificationPermissionResult(call: PluginCall) {
        launchScreenCaptureIntent(call)
    }

    private fun launchScreenCaptureIntent(call: PluginCall) {
        val projectionManager = context.getSystemService(
            android.content.Context.MEDIA_PROJECTION_SERVICE
        ) as MediaProjectionManager
        val captureIntent = projectionManager.createScreenCaptureIntent()
        startActivityForResult(call, captureIntent, "handleScreenCaptureResult")
    }

    @ActivityCallback
    private fun handleScreenCaptureResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return

        if (result.resultCode == Activity.RESULT_OK && result.data != null) {
            ScreenRecordService.onErrorListener = { errMsg ->
                notifyListeners(
                    "recordingError",
                    JSObject().apply { put("message", errMsg) }
                )
            }

            val serviceIntent = Intent(context, ScreenRecordService::class.java).apply {
                action = ScreenRecordService.ACTION_START
                putExtra(ScreenRecordService.EXTRA_RESULT_CODE, result.resultCode)
                putExtra(ScreenRecordService.EXTRA_DATA, result.data)
                putExtra(ScreenRecordService.EXTRA_RECORD_AUDIO, requestedAudio)
            }
            ContextCompat.startForegroundService(context, serviceIntent)

            call.resolve(
                JSObject().apply {
                    put("started", true)
                    put("recording", true)
                    put("recordAudio", requestedAudio)
                }
            )
        } else {
            call.reject("User denied Android screen capture permission")
        }
    }

    @PluginMethod
    fun pauseRecording(call: PluginCall) {
        val intent = Intent(context, ScreenRecordService::class.java).apply {
            action = ScreenRecordService.ACTION_PAUSE
        }
        context.startService(intent)
        call.resolve(JSObject().apply { put("paused", true) })
    }

    @PluginMethod
    fun resumeRecording(call: PluginCall) {
        val intent = Intent(context, ScreenRecordService::class.java).apply {
            action = ScreenRecordService.ACTION_RESUME
        }
        context.startService(intent)
        call.resolve(JSObject().apply { put("paused", false) })
    }

    @PluginMethod
    fun stopRecording(call: PluginCall) {
        if (!ScreenRecordService.isRecording) {
            call.resolve(JSObject().apply { put("stopped", true) })
            return
        }

        ScreenRecordService.onCompletedListener = { output ->
            if (output != null) {
                call.resolve(
                    JSObject().apply {
                        put("stopped", true)
                        put("uri", output.uri)
                        put("fileName", output.fileName)
                        put("mimeType", output.mimeType)
                        put("sizeBytes", output.sizeBytes)
                        put("durationSec", output.durationSec)
                        put("recordAudio", output.recordAudio)
                    }
                )
            } else {
                call.reject("Screen recording produced no output file")
            }
        }

        val intent = Intent(context, ScreenRecordService::class.java).apply {
            action = ScreenRecordService.ACTION_STOP
        }
        context.startService(intent)
    }

    @PluginMethod
    fun getStatus(call: PluginCall) {
        call.resolve(
            JSObject().apply {
                put("isRecording", ScreenRecordService.isRecording)
                put("isPaused", ScreenRecordService.isPaused)
                put("elapsedSeconds", ScreenRecordService.getElapsedSeconds())
            }
        )
    }
}
