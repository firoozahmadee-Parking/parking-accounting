package com.firoozahmadee.easyaccounting

import android.app.Activity
import android.app.AlertDialog
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.widget.*
import java.text.NumberFormat
import java.util.Locale

class MainActivity : Activity() {
    private lateinit var db: TransactionDb
    private lateinit var page: LinearLayout
    private val names = arrayOf("صندوق", "صرافی", "بانک")
    private val keys = arrayOf("cash", "exchange", "bank")

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        db = TransactionDb(this)
        showHome()
    }

    private fun label(value: String, size: Float = 16f, bold: Boolean = false): TextView =
        TextView(this).apply {
            text = value
            textSize = size
            gravity = Gravity.RIGHT
            textDirection = View.TEXT_DIRECTION_RTL
            setTextColor(0xFF182333.toInt())
            if (bold) setTypeface(typeface, android.graphics.Typeface.BOLD)
            setPadding(10, 12, 10, 12)
        }

    private fun button(value: String, action: () -> Unit) =
        Button(this).apply { text = value; isAllCaps = false; setOnClickListener { action() } }

    private fun newPage() {
        page = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(18, 18, 18, 18)
        }
        setContentView(ScrollView(this).apply { addView(page) })
    }

    private fun showHome() {
        newPage()
        page.addView(label("حسابداری آسان", 25f, true))
        page.addView(label("نسخه آزمایشی سبک اندروید", 13f))
        val b = db.balances()
        page.addView(label("موجودی صندوق: " + money(b["cash"] ?: 0.0) + " افغانی", 17f, true))
        page.addView(label("موجودی صرافی: " + money(b["exchange"] ?: 0.0) + " افغانی", 17f, true))
        page.addView(label("موجودی بانک: " + money(b["bank"] ?: 0.0) + " افغانی", 17f, true))
        page.addView(button("ثبت درآمد") { entry("income") })
        page.addView(button("ثبت مصرف") { entry("expense") })
        page.addView(button("انتقال مالی") { entry("transfer") })
        page.addView(label("آخرین معاملات", 19f, true))
        db.latest().forEach { item ->
            val row = label(item.typeLabel + " | " + money(item.amount) + " افغانی\n" + item.note + " • " + item.date, 14f)
            row.setBackgroundColor(0xFFF1F5F9.toInt())
            row.setOnLongClickListener {
                AlertDialog.Builder(this).setMessage("این معامله حذف شود؟")
                    .setNegativeButton("انصراف", null)
                    .setPositiveButton("حذف") { _, _ -> db.remove(item.id); showHome() }.show()
                true
            }
            page.addView(row)
        }
        page.addView(label("این نسخه هنوز آزمایشی است و همه امکانات نسخه اصلی به آن منتقل نشده‌اند.", 12f))
    }

    private fun entry(type: String) {
        val form = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(18, 8, 18, 8) }
        val amount = EditText(this).apply { hint = "مبلغ به افغانی"; inputType = 8194 }
        val note = EditText(this).apply { hint = "توضیحات (اختیاری)" }
        val account = Spinner(this).apply {
            adapter = ArrayAdapter(this@MainActivity, android.R.layout.simple_spinner_dropdown_item, names)
        }
        form.addView(amount)
        form.addView(label(if (type == "transfer") "انتقال از حساب" else "حساب"))
        form.addView(account)
        form.addView(note)
        val dialog = AlertDialog.Builder(this)
            .setTitle(if (type == "income") "ثبت درآمد" else if (type == "expense") "ثبت مصرف" else "انتقال مالی")
            .setView(form).setNegativeButton("انصراف", null).setPositiveButton("ذخیره", null).create()
        dialog.setOnShowListener {
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                val value = amount.text.toString().replace(",", "").replace("٫", ".").toDoubleOrNull()
                if (value == null || value <= 0) { amount.error = "مبلغ معتبر وارد کنید"; return@setOnClickListener }
                val index = account.selectedItemPosition.coerceIn(0, 2)
                val from = keys[index]
                val to = if (type == "transfer") keys[(index + 1) % keys.size] else from
                db.add(type, value, from, to, note.text.toString())
                dialog.dismiss()
                showHome()
            }
        }
        dialog.show()
    }

    private fun money(value: Double): String = NumberFormat.getNumberInstance(Locale("fa", "AF")).format(value)

    override fun onDestroy() {
        db.close()
        super.onDestroy()
    }
}
