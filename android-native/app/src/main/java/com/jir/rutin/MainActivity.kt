package com.jir.rutin

import android.os.Bundle
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(HabitNativePlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}
