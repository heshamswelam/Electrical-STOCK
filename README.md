# Electrical STOCK

## تشغيل زرار «صرف» (مرة واحدة)
1. افتح https://console.firebase.google.com بحساب Google واعمل Project جديد على خطة Spark المجانية.
2. من **Realtime Database** اختار **Create database**، وبعدين **Locked mode**.
3. في تبويب **Rules** امسح المكتوب، والصق محتوى `database.rules.json`، وبعدين **Publish**.
4. انسخ لينك قاعدة البيانات من تبويب **Data** وحطه في `config.js`.

أي حد معاه لينك الأبلكيشن يقدر يصرف ويتراجع. كل عملية بتتسجل في «سجل الصرف».

## تحديث الأرصدة
`stock.json` بيتعمل من شيت الإكسل. أول سطر فيه `id`، ولازم يتغير مع كل شيت جديد عشان خصم الصرف يبدأ من الأول.
