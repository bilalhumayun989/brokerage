"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type AppLanguage = "en" | "ur";
const LanguageContext = createContext<{ language: AppLanguage; toggle: () => void; t: (text: string) => string }>({
  language: "en",
  toggle: () => {},
  t: (text) => text,
});

const urdu: Record<string, string> = {
  "Entry": "اندراج", "Ledgers": "کھاتے", "Recovery": "وصولی", "New Entry": "نیا اندراج", "Add Party": "پارٹی شامل کریں",
  "Party ledgers": "پارٹی کے کھاتے", "Party filter": "پارٹی فلٹر", "Choose a party to filter this report.": "رپورٹ فلٹر کرنے کے لیے پارٹی منتخب کریں۔",
  "View as": "بطور دیکھیں", "Records": "ریکارڈ", "Parties": "پارٹیاں", "Search parties": "پارٹیاں تلاش کریں", "View all": "سب دیکھیں", "Show fewer": "کم دکھائیں", "All parties": "تمام پارٹیاں", "All": "تمام", "Today": "آج", "This week": "اس ہفتے", "This month": "اس ماہ", "Custom": "مخصوص مدت",
  "Date": "تاریخ", "Party": "پارٹی", "Buyer": "خریدار", "Quality": "کوالٹی", "Bags": "تھیلے", "Price / bag": "فی تھیلا قیمت", "Brokerage / bag": "فی تھیلا بروکریج", "Total amount": "کل رقم", "Total brokery": "کل بروکریج", "Save entry": "اندراج محفوظ کریں", "Sale details": "فروخت کی تفصیل", "Remarks / note": "ریمارکس / نوٹ", "Entries": "اندراجات", "Brokery": "بروکریج", "ledger": "کھاتہ", "recoveries": "وصولیاں", "Saving…": "محفوظ ہو رہا ہے…",
  "Total outstanding · all parties": "تمام پارٹیوں کی کل بقایا رقم", "Total outstanding": "کل بقایا رقم", "Outstanding for": "بقایا رقم برائے", "Total brokerage": "کل بروکریج", "Recovered so far": "اب تک وصول شدہ", "Remaining balance": "باقی رقم", "Amount recovered": "وصول شدہ رقم", "Recovery date": "وصولی کی تاریخ", "Record recovery": "وصولی درج کریں", "Fully paid": "مکمل ادا شدہ", "All party balances": "تمام پارٹیوں کے بقایا جات", "View all parties": "تمام پارٹیاں دیکھیں", "Show fewer parties": "کم پارٹیاں دکھائیں", "Recovered": "وصول شدہ", "of": "میں سے", "Party balances": "پارٹیوں کے بقایا جات", "Recovery recorded": "وصولی درج ہو گئی", "Recovery history": "وصولیوں کی تاریخ", "Money recovered from this party": "اس پارٹی سے وصول شدہ رقم", "No recoveries recorded for this party yet.": "اس پارٹی کی ابھی کوئی وصولی درج نہیں ہوئی۔",
  "Search buyer, quality, or date": "خریدار، کوالٹی یا تاریخ تلاش کریں", "Export CSV": "CSV برآمد کریں", "Export PDF": "PDF برآمد کریں", "Preparing…": "تیار ہو رہا ہے…", "Export filtered CSV": "فلٹر شدہ CSV برآمد کریں", "Back to Ledgers": "کھاتوں پر واپس جائیں", "No entries found": "کوئی اندراج نہیں ملا", "No parties yet": "ابھی کوئی پارٹی نہیں",
  "Sign out?": "سائن آؤٹ کریں؟", "Sign out": "سائن آؤٹ", "Cancel": "منسوخ", "Save": "محفوظ کریں", "Edit": "ترمیم", "Delete": "حذف کریں", "Details": "تفصیل", "Search": "تلاش", "Close": "بند کریں", "Retry": "دوبارہ کوشش کریں", "Check again": "دوبارہ چیک کریں", "Profile": "پروفائل", "Account": "اکاؤنٹ", "Signed in as": "اس اکاؤنٹ سے سائن اِن ہیں", "Privacy Policy": "رازداری کی پالیسی", "Delete account": "اکاؤنٹ حذف کریں", "Delete account permanently?": "کیا اکاؤنٹ مستقل طور پر حذف کریں؟", "Delete permanently": "مستقل حذف کریں", "Type or choose a party": "پارٹی لکھیں یا منتخب کریں", "Buyer name": "خریدار کا نام", "Type or choose a quality": "کوالٹی لکھیں یا منتخب کریں", "Loading…": "لوڈ ہو رہا ہے…", "Search party name": "پارٹی کا نام تلاش کریں", "Select party": "پارٹی منتخب کریں", "No matching parties": "کوئی مماثل پارٹی نہیں ملی", "Add a party from Entry first": "پہلے اندراج میں پارٹی شامل کریں", "No parties match": "کوئی مماثل پارٹی نہیں", "No parties found": "کوئی پارٹی نہیں ملی", "No qualities found": "کوئی کوالٹی نہیں ملی", "Add a note for this entry (optional)": "اس اندراج کے لیے نوٹ لکھیں (اختیاری)",
  "Select date range": "تاریخ کی مدت منتخب کریں", "Start date": "شروع کی تاریخ", "End date": "اختتام کی تاریخ", "Remarks": "ریمارکس", "Party quality": "پارٹی کی کوالٹی", "Entry quality": "اندراج کی کوالٹی", "Edit entry": "اندراج میں ترمیم", "Price of 1 bag": "ایک تھیلے کی قیمت", "Party name": "پارٹی کا نام", "Brokery per bag": "فی تھیلا بروکریج", "Archived parties": "محفوظ شدہ پارٹیاں", "No archived parties": "کوئی محفوظ شدہ پارٹی نہیں", "Restore party": "پارٹی بحال کریں", "Delete party and all history permanently": "پارٹی اور تمام ریکارڈ مستقل حذف کریں", "Delete party and history permanently?": "کیا پارٹی اور اس کا ریکارڈ مستقل حذف کریں؟", "Clear party filter": "پارٹی فلٹر ہٹائیں", "Clear party search": "پارٹی کی تلاش صاف کریں", "Clear search": "تلاش صاف کریں", "More options": "مزید اختیارات", "Archived party": "محفوظ شدہ پارٹی", "View party ledger": "پارٹی کا کھاتہ دیکھیں", "Transactions, quality, bags, and payments in one place.": "لین دین، کوالٹی، تھیلے اور ادائیگیاں ایک جگہ دیکھیں۔", "Default Rs 50": "طے شدہ رقم 50 روپے",
  "Archived": "آرکائیو شدہ", "Restore user": "صارف بحال کریں", "Move to archive": "آرکائیو میں منتقل کریں", "Move user to archive?": "صارف کو آرکائیو میں منتقل کریں؟", "Delete user permanently?": "صارف کو مستقل حذف کریں؟",
  "Pending": "زیرِ التوا", "Approved": "منظور شدہ", "Rejected": "نامنظور", "Admin Panel": "ایڈمن پینل", "Refresh users": "صارفین تازہ کریں", "No users in this list": "اس فہرست میں کوئی صارف نہیں", "User approved": "صارف منظور ہو گیا", "User rejected": "صارف نامنظور ہو گیا", "Approve": "منظور کریں", "Reject user": "صارف نامنظور کریں", "Delete user": "صارف حذف کریں", "Delete user and data": "صارف اور اس کا ڈیٹا حذف کریں", "Delete user?": "کیا صارف حذف کریں؟", "Admin": "ایڈمن", "User": "صارف", "Joined": "شمولیت",
  "Profile menu": "پروفائل مینو", "Other": "دیگر", "Edit party": "پارٹی میں ترمیم", "Save party": "پارٹی محفوظ کریں", "Refresh parties": "پارٹیاں تازہ کریں", "Archive party": "پارٹی محفوظ کریں", "Archive party?": "کیا پارٹی محفوظ کریں؟", "Delete entry?": "کیا اندراج حذف کریں؟", "Your account request was declined.": "آپ کی اکاؤنٹ درخواست نامنظور کر دی گئی۔", "Approval pending": "منظوری زیرِ التوا", "Account request declined": "اکاؤنٹ درخواست نامنظور", "You will need to sign in again to access your parties and entries.": "اپنی پارٹیوں اور اندراجات تک رسائی کے لیے دوبارہ سائن اِن کرنا ہوگا۔", "Permanently delete": "مستقل طور پر حذف کریں", "This permanently deletes your account, parties, and entries. You cannot undo this action.": "اس سے آپ کا اکاؤنٹ، پارٹیاں اور اندراجات مستقل حذف ہو جائیں گے۔ یہ واپس نہیں ہو سکتا۔", "This will permanently delete": "یہ مستقل طور پر حذف کرے گا", "per bag": "فی تھیلا", "No parties yet. Add the first party from Entry.": "ابھی کوئی پارٹی نہیں۔ پہلے اندراج میں پارٹی شامل کریں۔", "Loading page…": "صفحہ لوڈ ہو رہا ہے…", "Deleting…": "حذف ہو رہا ہے…", "No party quality note recorded.": "پارٹی کی کوالٹی کا کوئی نوٹ درج نہیں ہے۔", "Switch to Urdu": "اردو میں تبدیل کریں", "Switch to English": "انگریزی میں تبدیل کریں",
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
