"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type AppLanguage = "en" | "ur";
const LanguageContext = createContext<{ language: AppLanguage; toggle: () => void; t: (text: string) => string }>({
  language: "en",
  toggle: () => {},
  t: (text) => text,
});

const urdu: Record<string, string> = {
  Entry: "اندراج", Ledgers: "کھاتے", Recovery: "وصولی", "New Entry": "نیا اندراج", "Add Party": "پارٹی شامل کریں",
  "Party ledgers": "پارٹی کھاتے", "Party filter": "پارٹی فلٹر", "Choose a party to filter this report.": "رپورٹ فلٹر کرنے کے لیے پارٹی منتخب کریں۔",
  "View as": "دیکھیں بطور", Records: "اندراجات", Parties: "پارٹیاں", "Search parties": "پارٹی تلاش کریں",
  "View all": "سب دیکھیں", "Show fewer": "کم دکھائیں", "All parties": "تمام پارٹیاں", "All": "تمام", Today: "آج", "This week": "اس ہفتے", "This month": "اس ماہ", Custom: "مخصوص مدت",
  Date: "تاریخ", Party: "پارٹی", Buyer: "خریدار", Quality: "کوالٹی", Bags: "تھیلے", "Price / bag": "فی تھیلا قیمت", "Brokerage / bag": "فی تھیلا بروکریج", "Total amount": "کل رقم", "Total brokery": "کل بروکریج", "Save entry": "اندراج محفوظ کریں", "Sale details": "فروخت کی تفصیل", "Remarks / note": "ریمارکس / نوٹ", Entries: "اندراجات", Brokery: "بروکریج", ledger: "کھاتہ", recoveries: "وصولیاں", "Saving…": "محفوظ ہو رہا ہے…",
  "Total outstanding · all parties": "تمام پارٹیوں کی کل بقایا رقم", "Total outstanding": "کل بقایا رقم", "Outstanding for": "بقایا رقم برائے", "Total brokerage": "کل بروکریج", "Recovered so far": "اب تک وصول شدہ", "Remaining balance": "باقی رقم", "Amount recovered": "وصول شدہ رقم", "Recovery date": "وصولی کی تاریخ", "Record recovery": "وصولی درج کریں", "Fully paid": "مکمل وصول", "All party balances": "تمام پارٹیوں کے بقایا جات", "View all parties": "تمام پارٹیاں دیکھیں", "Show fewer parties": "کم پارٹیاں دکھائیں", "Recovered": "وصول شدہ", "of": "میں سے", "Party balances": "پارٹیوں کے بقایا جات", "Recovery recorded": "وصولی درج ہو گئی", "Recovery history": "وصولیوں کی تاریخ", "Money recovered from this party": "اس پارٹی سے وصول شدہ رقم", "No recoveries recorded for this party yet.": "اس پارٹی سے ابھی کوئی وصولی درج نہیں ہوئی۔",
  "Search buyer, quality, or date": "خریدار، کوالٹی یا تاریخ تلاش کریں", "Export CSV": "CSV برآمد کریں", "Export PDF": "PDF برآمد کریں", "Preparing…": "تیار ہو رہا ہے…", "Export filtered CSV": "فلٹر شدہ CSV برآمد کریں", "Back to Ledgers": "کھاتوں پر واپس جائیں", "No entries found": "کوئی اندراج نہیں ملا", "No parties yet": "ابھی کوئی پارٹی نہیں",
  "Sign out?": "سائن آؤٹ کریں؟", "Sign out": "سائن آؤٹ", "Cancel": "منسوخ", "Save": "محفوظ کریں", "Edit": "ترمیم", "Delete": "حذف", "Details": "تفصیل", "Search": "تلاش",
  Profile: "پروفائل", "Privacy Policy": "رازداری کی پالیسی", "Delete account": "اکاؤنٹ حذف کریں", "Delete account permanently?": "اکاؤنٹ مستقل طور پر حذف کریں؟", "Delete permanently": "مستقل حذف کریں", "Type or choose a party": "پارٹی لکھیں یا منتخب کریں", "Buyer name": "خریدار کا نام", "Type or choose a quality": "کوالٹی لکھیں یا منتخب کریں", "Loading…": "لوڈ ہو رہا ہے…", "Search party name": "پارٹی کا نام تلاش کریں", "Select party": "پارٹی منتخب کریں", "No matching parties": "کوئی مماثل پارٹی نہیں ملی", "Add a party from Entry first": "پہلے اندراج سے پارٹی شامل کریں", "No parties match": "کوئی پارٹی مماثل نہیں", "No parties found": "کوئی پارٹی نہیں ملی", "No qualities found": "کوئی کوالٹی نہیں ملی", "Add a note for this entry (optional)": "اس اندراج کے لیے نوٹ لکھیں (اختیاری)",
};

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<AppLanguage>("en");
  useEffect(() => {
    const saved = localStorage.getItem("brokery-language");
    if (saved === "ur" || saved === "en") setLanguage(saved);
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ur" ? "rtl" : "ltr";
  }, [language]);
  const toggle = () => setLanguage((current) => {
    const next = current === "en" ? "ur" : "en";
    localStorage.setItem("brokery-language", next);
    return next;
  });
  const t = (text: string) => language === "ur" ? (urdu[text] ?? text) : text;
  return <LanguageContext.Provider value={{ language, toggle, t }}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}
