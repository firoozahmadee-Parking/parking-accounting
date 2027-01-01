package com.firoozahmadee.hesabdariasaan

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { MaterialTheme { DevelopmentHome() } }
    }
}

@Composable
private fun DevelopmentHome() {
    val sections = listOf(
        "تمام درآمدها",
        "تمام مصارف",
        "موجودی صندوق",
        "موجودی صرافی",
        "موجودی بانک",
        "انتقالات مالی",
        "قرض و طلب",
        "حساب شخصی مدیر",
        "گزارشات",
        "پشتیبان‌گیری و بازیابی",
        "تنظیمات"
    )
    CompositionLocalProvider(LocalLayoutDirection provides androidx.compose.ui.unit.LayoutDirection.Rtl) {
        Column(
            modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(18.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text("بسم الله الرحمن الرحیم", fontSize = 16.sp)
            Spacer(Modifier.height(10.dp))
            Text("حسابداری آسان", fontSize = 25.sp, fontWeight = FontWeight.Bold)
            Text("نسخه بومی اندروید — در حال توسعه", fontSize = 13.sp)
            Spacer(Modifier.height(20.dp))
            sections.forEach { title ->
                Card(Modifier.fillMaxWidth().padding(vertical = 5.dp)) {
                    Text(title, modifier = Modifier.fillMaxWidth().padding(18.dp), fontSize = 16.sp)
                }
            }
        }
    }
}
