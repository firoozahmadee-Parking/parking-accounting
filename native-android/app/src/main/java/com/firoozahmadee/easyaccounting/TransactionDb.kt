package com.firoozahmadee.easyaccounting

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class Entry(val id: Long, val type: String, val amount: Double, val account: String, val toAccount: String, val note: String, val date: String) {
    val typeLabel: String get() = when (type) { "income" -> "درآمد"; "expense" -> "مصرف"; else -> "انتقال" }
}

class TransactionDb(context: Context) : SQLiteOpenHelper(context, "easy_accounting.db", null, 1) {
    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL("CREATE TABLE transactions (id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL, amount REAL NOT NULL, account TEXT NOT NULL, to_account TEXT NOT NULL, note TEXT NOT NULL, date TEXT NOT NULL)")
    }
    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {}

    fun add(type: String, amount: Double, account: String, toAccount: String, note: String) {
        val values = ContentValues().apply {
            put("type", type); put("amount", amount); put("account", account)
            put("to_account", toAccount); put("note", note)
            put("date", SimpleDateFormat("yyyy/MM/dd", Locale.US).format(Date()))
        }
        writableDatabase.insertOrThrow("transactions", null, values)
    }
    fun remove(id: Long) { writableDatabase.delete("transactions", "id=?", arrayOf(id.toString())) }

    fun latest(): List<Entry> {
        val rows = mutableListOf<Entry>()
        readableDatabase.rawQuery("SELECT id,type,amount,account,to_account,note,date FROM transactions ORDER BY id DESC LIMIT 30", null).use { c ->
            while (c.moveToNext()) rows.add(Entry(c.getLong(0), c.getString(1), c.getDouble(2), c.getString(3), c.getString(4), c.getString(5), c.getString(6)))
        }
        return rows
    }

    fun balances(): Map<String, Double> {
        val sums = mutableMapOf("cash" to 0.0, "exchange" to 0.0, "bank" to 0.0)
        readableDatabase.rawQuery("SELECT type,amount,account,to_account FROM transactions", null).use { c ->
            while (c.moveToNext()) {
                val type = c.getString(0); val amount = c.getDouble(1)
                val from = c.getString(2); val to = c.getString(3)
                when (type) {
                    "income" -> sums[from] = (sums[from] ?: 0.0) + amount
                    "expense" -> sums[from] = (sums[from] ?: 0.0) - amount
                    "transfer" -> {
                        sums[from] = (sums[from] ?: 0.0) - amount
                        sums[to] = (sums[to] ?: 0.0) + amount
                    }
                }
            }
        }
        return sums
    }
}
