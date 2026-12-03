package com.pcmaster.simulator

import android.os.Bundle
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(ScreenRecorderPlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}
