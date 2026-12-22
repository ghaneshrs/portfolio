/* Saycost parser · © 2026 Ghanesh RS · All rights reserved */
/* Bolo parser: turns a spoken sentence or a bank SMS into a transaction. Pure function, no network. */
(function (root) {
  const MERCHANTS = [
    ["zepto", "Zepto", "Groceries", "Online"], ["blinkit", "Blinkit", "Groceries", "Online"], ["instamart", "Instamart", "Groceries", "Online"],
    ["bigbasket", "BigBasket", "Groceries", "Online"], ["big basket", "BigBasket", "Groceries", "Online"], ["dmart", "DMart", "Groceries", null],
    ["swiggy", "Swiggy", "Food", "Online"], ["zomato", "Zomato", "Food", "Online"], ["starbucks", "Starbucks", "Food", null], ["dominos", "Domino's", "Food", "Online"],
    ["uber", "Uber", "Transport", null], ["ola", "Ola", "Transport", null], ["rapido", "Rapido", "Transport", null], ["namma yatri", "Namma Yatri", "Transport", null],
    ["amazon", "Amazon", "Shopping", "Online"], ["flipkart", "Flipkart", "Shopping", "Online"], ["myntra", "Myntra", "Shopping", "Online"], ["ajio", "Ajio", "Shopping", "Online"], ["meesho", "Meesho", "Shopping", "Online"], ["nykaa", "Nykaa", "Shopping", "Online"],
    ["netflix", "Netflix", "Subscriptions", "Card"], ["spotify", "Spotify", "Subscriptions", "Card"], ["hotstar", "Hotstar", "Subscriptions", null], ["prime", "Prime", "Subscriptions", null], ["youtube", "YouTube", "Subscriptions", null],
    ["bookmyshow", "BookMyShow", "Fun", "Online"], ["pvr", "PVR", "Fun", null],
    ["apollo", "Apollo", "Health", null], ["pharmeasy", "PharmEasy", "Health", "Online"], ["1mg", "1mg", "Health", "Online"],
    ["airtel", "Airtel", "Bills", null], ["jio", "Jio", "Bills", null], ["bescom", "BESCOM", "Bills", null], ["irctc", "IRCTC", "Travel", "Online"], ["makemytrip", "MakeMyTrip", "Travel", "Online"], ["indigo", "IndiGo", "Travel", "Online"]
  ];
  const CATS = [
    ["Groceries", /\b(kaaikari|kaikari|kaai|paal|arisi|sabzi|doodh|grocer(y|ies)|vegetables?|veggies|fruits?|milk|kirana|maligai|saaman|provisions|rice|atta|eggs?|supermarket)\b/],
    ["Food", /\b(saapadu|sapadu|tiffin|kaapi|kapi|tea kadai|food|lunch|dinner|breakfast|snacks?|coffee|tea|chai|restaurant|hotel|biryani|pizza|dosa|cafe|juice|dessert|ice ?cream|treat)\b/],
    ["Transport", /\b(transport|commute|cab|taxi|car|bike|auto|rickshaw|metro|bus|train ticket|petrol|diesel|fuel|parking|toll|bike service|ride)\b/],
    ["IT & software", /\b(software|softwares|laptop|computer|pc|desktop|monitor|keyboard|mouse|ssd|hard ?disk|pen ?drive|printer|ink cartridge|router|hosting|domain|server|cloud|aws|azure|vercel|github|figma|claude|chatgpt|openai|gemini|adobe|canva|notion|microsoft|office 365|antivirus|app store|play store|it expense|it stuff|i\.t\.|tech|gadget repair|laptop repair)\b/],
    ["Shopping", /\b(shopping|clothes|shirt|shoes?|dress|gift|gadget|phone case|headphones|bag|watch)\b/],
    ["Bills", /\b(electricity|current bill|water bill|gas bill|cylinder|recharge|wifi|wi-fi|broadband|internet|mobile bill|phone bill|dth|bill)\b/],
    ["Rent", /\b(rent|maintenance|society)\b/],
    ["Health", /\b(health|medicines?|medical|pharmacy|chemist|doctor|hospital|clinic|tests?|gym|fitness|yoga)\b/],
    ["Fun", /\b(fun|entertainment|movie|cinema|concert|game|party|drinks|beer|outing)\b/],
    ["Subscriptions", /\b(subscription|membership|renewal|plan)\b/],
    ["Travel", /\b(flight|hotel stay|trip|travel|holiday|train)\b/],
    ["Family", /\b(mom|mother|dad|father|parents|wife|husband|kids?|son|daughter|school fees?|tuition|temple|donation|pooja|puja)\b/],
    ["Investments", /\b(sip|mutual funds?|stocks?|shares|fd|fixed deposit|gold|ppf|nps)\b/]
  ];
  const INCOME = /\b(got|received|receive|credited|deposited|salary|refund(ed)?|earned|income|cashback|reimburse(d|ment)?|paid me|sent me|bonus|interest|dividend|credits?|freelance payment|invoice paid)\b/;
  const STOP = new Set(["the", "a", "an", "my", "for", "on", "in", "at", "to", "from", "today", "yesterday", "cash", "upi", "card", "gpay", "phonepe", "paytm", "rupees", "rs"]);

  // Spoken Tamil / Hindi / English number words → digits ("ezhunooru" → 700, "do sau" → 200, "rendu aayiram" → 2000)
  const UNITS = {oru:1,onnu:1,one:1,ek:1,rendu:2,irandu:2,two:2,do:2,moonu:3,munu:3,three:3,teen:3,naalu:4,nalu:4,four:4,char:4,chaar:4,anju:5,ainthu:5,five:5,paanch:5,panch:5,aaru:6,six:6,chhe:6,che:6,ezhu:7,yezhu:7,seven:7,saat:7,ettu:8,eight:8,aath:8,ombodhu:9,onbathu:9,nine:9,nau:9,pathu:10,ten:10,das:10};
  const HUND = {nooru:100,nuru:100,hundred:100,sau:100,irunooru:200,munnooru:300,naanooru:400,nanooru:400,ainooru:500,arunooru:600,aranooru:600,ezhunooru:700,yezhunooru:700,ennooru:800,tholayiram:900,thollayiram:900};
  const THOU = {aayiram:1000,ayiram:1000,thousand:1000,hazaar:1000,hazar:1000,hajar:1000,lakh:100000,lakhs:100000,laksham:100000,latcham:100000};
  // Speech engines spell Tamil and Hindi money words many ways, and may return Tamil or Devanagari script.
  // Map them all to one romanized form before reading numbers.
  const SCRIPT = [
    // Payment apps and brands as speech engines write them in Tamil and Hindi script (longest first)
    // Longer brand and app spellings first (31 Oct evening, from real phone transcripts)
    ["பேட்டியம்","paytm"],["பேட்டிஎம்","paytm"],["பே டியம்","paytm"],["பேடிம்","paytm"],["கூகுள் பெயர்","google pay"],["கூகுள் பெ","google pay"],["கூகிள் பெயர்","google pay"],
    ["அமேசான் பே","amazon pay"],["अमेजॉन पे","amazon pay"],["अमेज़ॉन पे","amazon pay"],["अमेजन पे","amazon pay"],["बिग बॉस्केट","bigbasket"],["बिग बास्केट","bigbasket"],["बिगबास्केट","bigbasket"],["பிக்பாஸ்கெட்","bigbasket"],
    ["கூகுள் பிளே","google pay"],["கூகுள் பே","google pay"],["கூகிள் பே","google pay"],["கூகுள்பே","google pay"],["ஜிபே","gpay"],["ஜி பே","gpay"],
    ["போன் பே","phonepe"],["போன்பே","phonepe"],["ஃபோன்பே","phonepe"],["ஃபோன் பே","phonepe"],["பே டி எம்","paytm"],["பேடிஎம்","paytm"],["பேடியம்","paytm"],
    ["அமேசான் பே","amazon pay"],["அமேசான்","amazon"],["யுபிஐ","upi"],["யூபிஐ","upi"],["கார்டு","card"],["கார்ட்","card"],
    ["ஸ்விக்கி","swiggy"],["சொமாட்டோ","zomato"],["ஸொமாட்டோ","zomato"],["ஜெப்டோ","zepto"],["செப்டோ","zepto"],["பிளிங்கிட்","blinkit"],["பிக் பாஸ்கெட்","bigbasket"],
    ["ஃபிளிப்கார்ட்","flipkart"],["பிளிப்கார்ட்","flipkart"],["உபர்","uber"],["ஊபர்","uber"],["ஓலா","ola"],["ரேபிடோ","rapido"],["ராபிடோ","rapido"],["சம்பளம்","salary"],
    ["गूगल पे","google pay"],["गूगल पै","google pay"],["गूगलपे","google pay"],["जीपे","gpay"],["जी पे","gpay"],["फ़ोन पे","phonepe"],["फोन पे","phonepe"],["फ़ोनपे","phonepe"],["फोनपे","phonepe"],
    ["पेटीएम","paytm"],["पेटियम","paytm"],["अमेज़ॉन","amazon"],["अमेजॉन","amazon"],["अमेज़न","amazon"],["अमेजन","amazon"],["यूपीआई","upi"],["कार्ड","card"],
    ["स्विगी","swiggy"],["ज़ोमैटो","zomato"],["जोमैटो","zomato"],["ज़ेप्टो","zepto"],["जेप्टो","zepto"],["ब्लिंकिट","blinkit"],["फ्लिपकार्ट","flipkart"],["उबर","uber"],["ओला","ola"],["रैपिडो","rapido"],["सैलरी","salary"],
    ["இருபது","irupathu"],["முப்பது","muppathu"],["நாற்பது","naarpathu"],["ஐம்பது","ambathu"],["அம்பது","ambathu"],["அறுபது","arupathu"],["எழுபது","ezhupathu"],["எண்பது","enbathu"],["தொண்ணூறு","thonnooru"],["ஒன்று","onnu"],["ஒரு","oru"],["இரண்டு","rendu"],["ரெண்டு","rendu"],["மூன்று","moonu"],["மூணு","moonu"],["நான்கு","naalu"],["நாலு","naalu"],["ஐந்து","anju"],["அஞ்சு","anju"],["ஆறு","aaru"],["ஏழு","ezhu"],["எட்டு","ettu"],["ஒன்பது","ombodhu"],["பத்து","pathu"],
    ["இருநூறு","irunooru"],["முந்நூறு","munnooru"],["முன்னூறு","munnooru"],["நானூறு","naanooru"],["ஐநூறு","ainooru"],["ஐந்நூறு","ainooru"],["அறுநூறு","arunooru"],["எழுநூறு","ezhunooru"],["எண்ணூறு","ennooru"],["தொள்ளாயிரம்","tholayiram"],["நூறு","nooru"],["ஆயிரம்","aayiram"],["லட்சம்","lakh"],["ரூபாய்","rupees"],["ரூபா","rupees"],
    ["ஆட்டோ","auto"],["சாப்பாடு","saapadu"],["காபி","kaapi"],["டீ","tea"],["பால்","paal"],["காய்கறி","kaaikari"],["பெட்ரோல்","petrol"],["கேஷ்","cash"],["காசு","kaasu"],
    ["एक","ek"],["दो","do"],["तीन","teen"],["चार","char"],["पांच","paanch"],["पाँच","paanch"],["छह","chhe"],["सात","saat"],["आठ","aath"],["नौ","nau"],["दस","das"],["सौ","sau"],["हज़ार","hazaar"],["हजार","hazaar"],["लाख","lakh"],["रुपये","rupees"],["रुपए","rupees"],["रुपया","rupees"],
    ["चाय","chai"],["ऑटो","auto"],["खाना","food"],["दूध","doodh"],["सब्ज़ी","sabzi"],["सब्जी","sabzi"],["कैश","cash"],["नकद","nakad"],["का","ka"],["की","ki"]    ,["இன்கம்","income"],["வருமானம்","income"],["சேலரி","salary"],["கிரெடிட்","credit"],["க்ரெடிட்","credit"],["இன்ட்ரஸ்ட்","interest"],["இன்ட்ரெஸ்ட்","interest"],["வட்டி","interest"],["வங்கி","bank"],["பேங்க்","bank"],["ஷாப்பிங்","shopping"],["டெபிட்","debited"],["ஆன்லைன்","online"],["பஸ்","bus"],["பஸ்ஸு","bus"],["டாக்ஸி","taxi"],["கேப்","cab"],["மெட்ரோ","metro"],["ரயில்","train"],["டிரெயின்","train"],["காரு","car"],["கார்","car"],["பைக்","bike"],
    ["டிரஸ்","dress"],["ட்ரெஸ்","dress"],["டிரெஸ்","dress"],["துணி","clothes"],["சட்டை","shirt"],["செருப்பு","shoes"],["மருந்து","medicines"],["டாக்டர்","doctor"],["ஹாஸ்பிடல்","hospital"],
    ["மளிகை","maligai"],["அரிசி","arisi"],["வாடகை","rent"],["கரண்ட் பில்","current bill"],["ரீசார்ஜ்","recharge"],["பில்","bill"],["சினிமா","movie"],["படம்","movie"],["ஹோட்டல்","hotel"],["டிபன்","tiffin"],["பிரியாணி","biryani"],
    ["इनकम","income"],["आमदनी","income"],["वेतन","salary"],["तनख्वाह","salary"],["क्रेडिट","credit"],["इंटरेस्ट","interest"],["ब्याज","interest"],["बैंक","bank"],["शॉपिंग","shopping"],["डेबिट","debited"],["सेविंग","saving"],["ऑनलाइन","online"],["टैक्सी","taxi"],["कैब","cab"],["मेट्रो","metro"],["ट्रेन","train"],["पेट्रोल","petrol"],["बस","bus"],["कार","car"],["बाइक","bike"],
    ["सॉफ्टवेयर","software"],["सॉफ़्टवेयर","software"],["लैपटॉप","laptop"],["कंप्यूटर","computer"],["कम्प्यूटर","computer"],["सॉफ्टवेर","software"],["சாஃப்ட்வேர்","software"],["சாப்ட்வேர்","software"],["சாஃப்ட்வேர","software"],["லேப்டாப்","laptop"],["லாப்டாப்","laptop"],["கம்ப்யூட்டர்","computer"],["கணினி","computer"],
    ["ड्रेस","dress"],["कपड़े","clothes"],["कपडे","clothes"],["जूते","shoes"],["दवाई","medicines"],["दवा","medicines"],["डॉक्टर","doctor"],["किराना","kirana"],["राशन","groceries"],
    ["किराया","rent"],["बिजली","electricity"],["रिचार्ज","recharge"],["बिल","bill"],["फिल्म","movie"],["मूवी","movie"],["खाने","food"],["नाश्ता","breakfast"],["होटल","hotel"],["बिरयानी","biryani"]];
  function normWords(t){
    t = t.replace(/[௦-௯]/g, d => String(d.charCodeAt(0) - 0x0BE6)).replace(/[०-९]/g, d => String(d.charCodeAt(0) - 0x0966));
    for (const [w, r] of SCRIPT) t = t.split(w).join(" " + r + " ");
    t = t.replace(/\b(\d{1,3})((?:\s\d{2})*)\s(000)\b/g, (m, a, b, c) => a + b.replace(/\s/g, "") + c);
    return t
      // Common mishearings from browser speech
      .replace(/\b(?:u\s*p\s*i|uti|upii|yupi|you pee eye)\b/g, " upi ")
      .replace(/\b(?:outer|otto|aato|aatto|ato|autto)\b/g, " auto ")
      .replace(/\bover(?=\s+(?:cash|upi|card|ride|fare)\b)/g, " auto ")
      .replace(/\b(?:kaash|kesh|cache)\b/g, " cash ")
      .replace(/\b(?:pachaas|pachas|pachass|fifty)\b/g, " 50 ")
      .replace(/\b(?:maligai|maaligai)\b/g, " maligai ")
      .replace(/\b(?:g\s*pay|googlepay)\b/g, " gpay ")
      .replace(/\b(?:e[zl]h?u|yel?zh?u|yelu|eelu)\s*(?:n[ou]{1,2}r[ue]?)\b/g, " ezhunooru ")
      .replace(/\b(?:aru|aaru)\s*(?:n[ou]{1,2}r[ue]?)\b/g, " arunooru ")
      .replace(/\b(?:anju|ainthu|aindhu|ain|ai|i|ay|aay|aai|hai|eye)\s*(?:n[ou]{1,2}r[ue]?)\b/g, " ainooru ")
      .replace(/\b(?:doh|dho|dou)\b/g, " do ")
      .replace(/\b(ek|do|teen|char|chaar|paanch|panch|chhe|saat|aath|nau|\d+)\s+(?:so|sow|saw|sou|sao)\b/g, " $1 sau ")
      .replace(/\b(?:ettu|en|enn)\s*(?:n[ou]{1,2}r[ue]?)\b/g, " ennooru ")
      .replace(/\b(?:naalu|naa|nalu)\s*(?:n[ou]{1,2}r[ue]?)\b/g, " naanooru ")
      .replace(/\b(?:moonu|mun|munnu)\s*(?:n[ou]{1,2}r[ue]?)\b/g, " munnooru ")
      .replace(/\b(?:rendu|iru|irandu|eri|eru|iri|ire)\s*(?:n[ou]{1,2}r[ue]?)\b/g, " irunooru ")
      .replace(/\b(?:thol|thola|tholl)\s*a?a?y?iram\b/g, " tholayiram ")
      .replace(/\b(?:noor|noru|nuuru|nooru|nuru)\b/g, " nooru ")
      .replace(/\b(?:aayram|ayram|aayiram|ayiram|aayram)\b/g, " aayiram ")
      .replace(/\b(?:elu|yelu|eezhu)\b/g, " ezhu ")
      // Tamil tens, as speech engines spell them: ambathu, ambade, arvede, irubadhu...
      .replace(/\b(?:iru|eru|iri)(?:p|b|v)[aeo](?:th|dh|t|d)[aeiu]?\b/g, " __t20 ")
      .replace(/\b(?:mup|mupp|mu)(?:p|b|v)?[aeo](?:th|dh|t|d)[aeiu]?\b/g, " __t30 ")
      .replace(/\b(?:naar|nar|naal|naa)(?:p|b|v)[aeo](?:th|dh|t|d)[aeiu]?\b/g, " __t40 ")
      .replace(/\b(?:am|aim|aym|ayim|aiym)(?:p|b|v)[aeo](?:th|dh|t|d)[aeiu]?\b/g, " __t50 ")
      .replace(/\b(?:aru|ar|aar|aaru)(?:p|b|v)[aeo](?:th|dh|t|d)[aeiu]?\b/g, " __t60 ")
      .replace(/\b(?:ezhu|elu|ezu|yezhu|yelu|eezhu)(?:p|b|v)[aeo](?:th|dh|t|d)[aeiu]?\b/g, " __t70 ")
      .replace(/\b(?:en|em|enn)(?:p|b|v)[ao](?:th|dh|t|d)[aeiu]?\b/g, " __t80 ")
      .replace(/\b(?:thon|ton|thonn|tonn)n?[ou]{1,2}r[ue]?\b/g, " __t90 ")
      .replace(/\s{2,}/g, " ");
  }
  function wordsToNum(t){
    t = t.replace(/(\d+(?:\.\d+)?)\s*(aayiram|ayiram|hazaar|hazar|hajar)\b/g, "$1 thousand");
    t = t.replace(/\b(\d{1,2})\s*(?:sau|nooru|hundred)\b/g, (m, a) => " " + (+a * 100) + " ");
    return t.replace(/(?<![\d.]\s*)\b(?:(oru|onnu|one|ek|rendu|irandu|two|do|moonu|munu|three|teen|naalu|nalu|four|char|chaar|anju|ainthu|five|paanch|panch|aaru|six|chhe|ezhu|yezhu|seven|saat|ettu|eight|aath|ombodhu|onbathu|nine|nau|pathu|ten|das)\s+)?(nooru|nuru|hundred|sau|irunooru|munnooru|naanooru|nanooru|ainooru|arunooru|aranooru|ezhunooru|yezhunooru|ennooru|tholayiram|thollayiram|aayiram|ayiram|thousand|hazaar|hazar|hajar|lakh|lakhs|laksham|latcham)\b(?:\s+(?:and\s+)?(?:(oru|onnu|rendu|moonu|naalu|anju|aaru|ezhu|ettu|ombodhu|ek|do|teen|char|paanch)\s+)?(nooru|nuru|sau|irunooru|munnooru|naanooru|ainooru|arunooru|ezhunooru|ennooru|tholayiram|hundred)\b)?/g,
      (m,u1,big,u2,small)=>{ let v=(u1?UNITS[u1]:1)*(HUND[big]||THOU[big]); if(small) v+=(u2?UNITS[u2]:1)*HUND[small]; return " "+v+" "; })
      .replace(/\b(\d+)\s+__t(\d+)\b/g, (m,a,b)=> (+a>=100 && +a%100===0) ? " "+(+a + +b)+" " : m)
      .replace(/__t(\d+)/g, " $1 ");
  }
  const title = s => s.replace(/(^|\s)[a-z]/g, c => c.toUpperCase());

  function amountOf(t) {
    // 1) number tied to a currency marker (SMS style or "rs 700" / "700 rupees")
    let m = t.match(/(?:rs\.?|inr|₹)\s*([0-9]+(?:\.[0-9]{1,2})?)\s*(k|lakhs?|l)?\b/) || t.match(/\b([0-9]+(?:\.[0-9]{1,2})?)\s*(k|lakhs?)?\s*(?:rs|rupees|bucks|inr)\b/);
    // 2) otherwise the first standalone number that is not an account or card tail
    if (!m) {
      const re = /(?<![a-z0-9\/x*])([0-9]+(?:\.[0-9]{1,2})?)\s*(k|lakhs?|thousand)?\b/g; let x;
      while ((x = re.exec(t))) { const before = t.slice(Math.max(0, x.index - 14), x.index); if (/a\/c|ac |xx|\*\*|card |ending|acct\.? ?$|account (?:no\.? ?)?$|bank ?- ?$|bank ?: ?$|a\/c no\.? ?$/.test(before)) continue; m = x; break; }
    }
    if (!m) return null;
    let v = parseFloat(m[1]); const u = (m[2] || "").toLowerCase();
    if (u === "k" || u === "thousand") v *= 1000; else if (u.startsWith("l")) v *= 100000;
    return Math.round(v * 100) / 100;
  }

  /* v1.42: other currencies. "Paid USD 50", "$12.50", "20 euros". Returns {c, v} only when a foreign
     currency comes before any rupee amount, so "Rs 500 … USD" stays rupees. */
  const FXC = { "$": "USD", "us$": "USD", "usd": "USD", "dollar": "USD", "dollars": "USD", "€": "EUR", "eur": "EUR", "euro": "EUR", "euros": "EUR",
    "£": "GBP", "gbp": "GBP", "¥": "JPY", "jpy": "JPY", "yen": "JPY", "aed": "AED", "dirham": "AED", "dirhams": "AED", "sgd": "SGD", "s$": "SGD",
    "cad": "CAD", "c$": "CAD", "aud": "AUD", "a$": "AUD", "chf": "CHF", "thb": "THB", "baht": "THB", "myr": "MYR", "ringgit": "MYR",
    "sar": "SAR", "riyal": "SAR", "riyals": "SAR", "qar": "QAR", "hkd": "HKD", "nzd": "NZD", "cny": "CNY", "yuan": "CNY" };
  function fxOf(t) {
    const pre = /(?:^|[^a-z0-9$])(us\$|s\$|c\$|a\$|usd|eur|gbp|jpy|aed|sgd|cad|aud|chf|thb|myr|sar|qar|hkd|nzd|cny|\$|€|£|¥)\s*([0-9]+(?:\.[0-9]{1,2})?)/;
    const post = /\b([0-9]+(?:\.[0-9]{1,2})?)\s*(usd|dollars?|eur|euros?|gbp|yen|aed|dirhams?|sgd|cad|aud|chf|baht|myr|ringgit|riyals?|qar|hkd|nzd|yuan)\b/;
    const a = t.match(pre), b = t.match(post), m = a && (!b || a.index <= b.index) ? [a[1], a[2], a.index] : b ? [b[2], b[1], b.index] : null;
    if (!m) return null;
    const inr = t.search(/(?:rs\.?|inr|₹)\s*[0-9]|\b[0-9]+(?:\.[0-9]{1,2})?\s*(?:rs|rupees|inr)\b/);
    if (inr >= 0 && inr < m[2]) return null;
    return { c: FXC[m[0]], v: Math.round(parseFloat(m[1]) * 100) / 100 };
  }

  /* v1.18: real dates. "31st October", "Oct 31", "31/10", "in October", "last month", "last Saturday", "2 weeks ago".
     Returns the date and the text with the date words removed, so "31" is never read as the amount. */
  const MON = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
  const MI = m => ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"].indexOf(m.slice(0, 3));
  const WD = ["sunday","monday","tuesday","wednesday","thursday","friday","saturday"];
  const NW = { one: 1, a: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  function dateOf(t, now) {
    const today = new Date(now); today.setHours(12, 0, 0, 0);
    const mk = (y, m, d, yearSaid) => { const x = new Date(y, m, d, 12, 0, 0, 0); if (x.getMonth() !== m) return null; if (!yearSaid && x - today > 864e5) x.setFullYear(y - 1); return x; };
    const yr = y => !y ? null : +y < 100 ? 2000 + +y : +y;
    const PRE = "(?:(?:on|in|for|of|during|dated?)\\s+)?(?:the\\s+)?";
    let m, re;
    // 31st October / 31 of oct 2026
    re = new RegExp(PRE + "\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s,]*(?:of\\s+)?(" + MON + ")\\b(?:[\\s,]+(20\\d\\d))?");
    if ((m = t.match(re)) && +m[1] >= 1 && +m[1] <= 31) { const x = mk(yr(m[3]) || today.getFullYear(), MI(m[2]), +m[1], !!m[3]); if (x) return { date: x, rest: t.replace(m[0], " ") }; }
    // October 31st
    re = new RegExp(PRE + "\\b(" + MON + ")[\\s,]+(\\d{1,2})(?:st|nd|rd|th)?\\b(?![\\d.])(?:[\\s,]+(20\\d\\d))?");
    if ((m = t.match(re)) && +m[2] >= 1 && +m[2] <= 31) { const x = mk(yr(m[3]) || today.getFullYear(), MI(m[1]), +m[2], !!m[3]); if (x) return { date: x, rest: t.replace(m[0], " ") }; }
    // 31/10, 31-10-2026, 03-11-26 (day first, Indian style)
    if ((m = t.match(/(?:\b(?:on|dated?)\s+)?(?<![\d.\/-])(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{2,4}))?(?![\d\/-])/)) && +m[2] >= 1 && +m[2] <= 12) { const x = mk(yr(m[3]) || today.getFullYear(), +m[2] - 1, +m[1], !!m[3]); if (x) return { date: x, rest: t.replace(m[0], " ") }; }
    // the 31st (this month, or last month if that day is still ahead)
    if ((m = t.match(/\b(?:on\s+)?(?:the\s+)?(\d{1,2})(st|nd|rd|th)\b/)) && +m[1] >= 1 && +m[1] <= 31) { let x = mk(today.getFullYear(), today.getMonth(), +m[1], true); if (!x || x - today > 864e5) x = mk(today.getFullYear(), today.getMonth() - 1, +m[1], true); if (x) return { date: x, rest: t.replace(m[0], " ") }; }
    // in October (no day): the 1st of that month; this month: today
    re = new RegExp("\\b(?:(?:in|during|for|of|on|last)\\s+(" + MON + ")|(january|february|april|june|july|august|september|october|november|december|sept?|oct|nov|dec|aug|feb|jan))\\b(?:\\s+(20\\d\\d))?");
    if ((m = t.match(re))) { const mo = MI(m[1] || m[2]); if (mo === today.getMonth() && !m[3]) return { date: today, rest: t.replace(m[0], " ") }; const x = mk(yr(m[3]) || today.getFullYear(), mo, 1, !!m[3]); if (x) return { date: x, rest: t.replace(m[0], " ") }; }
    // last month / last week (English, Tamil, Hindi)
    if ((m = t.match(/\b(?:last|previous|pichle|pichhle|pichla)\s+(?:month|mahine|mahina)\b|pona maasam|pona masam|poona maasam|போன மாசம்|போன மாதம்|கடந்த மாதம்|पिछले महीने|पिछला महीना/))) return { date: mk(today.getFullYear(), today.getMonth() - 1, 1, true), rest: t.replace(m[0], " ") };
    if ((m = t.match(/\b(?:last|previous|pichle|pichhle)\s+(?:week|hafte|hafta)\b|pona vaaram|போன வாரம்|पिछले हफ्ते|पिछले हफ़्ते/))) { const x = new Date(today); x.setDate(x.getDate() - 7); return { date: x, rest: t.replace(m[0], " ") }; }
    // last Saturday / on Monday: the most recent one
    if ((m = t.match(/\b(last|on|this|past)?\s*(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/))) { const x = new Date(today); let back = (x.getDay() - WD.indexOf(m[2]) + 7) % 7; if (back === 0 && m[1] === "last") back = 7; x.setDate(x.getDate() - back); return { date: x, rest: t.replace(m[0], " ") }; }
    // 3 days ago / 2 weeks back / a month ago
    if ((m = t.match(/\b(\d{1,2}|one|a|two|three|four|five|six|seven|eight|nine|ten)\s+(days?|weeks?|months?)\s+(?:ago|back|before)\b/))) { const n = NW[m[1]] || +m[1], x = new Date(today); if (/^d/.test(m[2])) x.setDate(x.getDate() - n); else if (/^w/.test(m[2])) x.setDate(x.getDate() - 7 * n); else x.setMonth(x.getMonth() - n); return { date: x, rest: t.replace(m[0], " ") }; }
    return null;
  }
  function parse(text, now) {
    now = now || new Date();
    const raw = String(text || "").trim();
    let t = " " + wordsToNum(normWords(raw.toLowerCase())).replace(/,(?=\d{2,3}\b)/g, "").replace(/[“”"]/g, " ") + " ";
    const said = dateOf(t, now); if (said) t = " " + said.rest + " ";
    t = t.replace(/\b\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm|hrs)?\b|\b\d{1,2}\.\d{2}\s*(?:am|pm)\b/g, " "); // times are not amounts
    const fx = fxOf(t);
    const out = { amount: fx ? fx.v : amountOf(t), type: "expense", category: null, merchant: null, mode: null, date: null, note: raw };
    if (fx) out.cur = fx.c;

    // mode
    if (/credit card|debit card|\bcard\b|swiped/.test(t)) out.mode = "Card";
    else if (/\bupi\b|gpay|google pay|phonepe|phone pe|paytm|amazon pay|bhim|vpa|@ok|@ybl|@paytm|@axl/.test(t)) out.mode = "UPI";
    else if (/\b(cash|kaasu|kasu|nakad)\b/.test(t)) out.mode = "Cash";
    else if (/net ?banking|neft|imps|rtgs|bank transfer/.test(t)) out.mode = "Bank";

    // type: strip "credit card" first so it does not read as income
    const tt = t.replace(/credit card/g, " ");
    if (/\bdebited\b|\bspent\b|\bpaid\b(?! me)/.test(tt) && !/\bcredited to your\b|\bpaid me\b|\breceived\b/.test(tt)) out.type = "expense";
    if (INCOME.test(tt) && !/\bdebited\b/.test(tt)) out.type = "income";

    // merchant: known names, UPI handle, or the words after at/from/on/to
    for (const [k, name, cat, mode] of MERCHANTS) {
      if (new RegExp("\\b" + k + "\\b").test(t)) { out.merchant = name; out._mcat = cat; if (!out.mode && mode) out.mode = mode; break; }
    }
    if (!out.merchant) {
      const v = t.match(/(?:to vpa|vpa|to)\s+([a-z0-9._-]{3,})@[a-z]+/);
      if (v) { const base = v[1].replace(/[._-]?\d+$/, "").replace(/[._-]/g, " ").trim(); if (base) out.merchant = title(base); }
    }
    if (!out.merchant) {
      for (const w of t.matchAll(/\b(?:at|from|on|in|to)\s+([a-z][a-z0-9&' ]{1,28}?)(?=\s+(?:for|via|using|with|by|through|today|yesterday|last|this|on|in|at|and|paid|cash|upi|card)\b|\s*$)/g)) {
        const words = w[1].trim().split(/\s+/).filter(x => !STOP.has(x)); const cand = words.slice(0, 3).join(" ");
        if (cand && !CATS.some(([, re]) => re.test(" " + cand + " ")) && !/^\d/.test(cand)) { out.merchant = title(cand); break; } }
    }

    // category
    for (const [name, re] of CATS) { if (re.test(t)) { out.category = name; break; } }
    if (!out.category && out._mcat) out.category = out._mcat; delete out._mcat;
    if (out.type === "income") out.category = /salary/.test(t) ? "Salary" : /refund|cashback/.test(t) ? "Refund" : out.category && out.category !== "Family" ? out.category : "Income";
    if (!out.category) out.category = "Other";

    // date
    const d = new Date(now); d.setHours(12, 0, 0, 0);
    if (said) d.setTime(said.date.getTime());
    else if (/day before yesterday|\bday before\b|munthanaal|முந்தாநாள்|முந்தா நாள்/.test(t)) d.setDate(d.getDate() - 2);
    else if (/day after tomorrow/.test(t)) d.setDate(d.getDate() + 2);
    else if (/yesterday|last night|\bnethu\b|\bnetru\b|நேத்து|நேற்று/.test(t)) d.setDate(d.getDate() - 1);
    else if (/tomorrow|\bnaalaiku\b|\bnaalai\b|நாளைக்கு|நாளை/.test(t)) d.setDate(d.getDate() + 1);
    else { const ago = t.match(/(\d+|two|three|four|five) days ago/); if (ago) d.setDate(d.getDate() - ({ two: 2, three: 3, four: 4, five: 5 }[ago[1]] || +ago[1])); else d.setTime(now.getTime()); }
    out.date = d.toISOString();
    if (!out.mode) out.mode = "Not said";
    return out;
  }
  /* One sentence, many spends: "100 Zepto UPI, and 200 Uber cash yesterday" → two pieces.
     Split at commas and words like and, then, aur, appuram, அப்புறம், और, फिर. A piece without its own amount (10 or more)
     joins the one before it, so "700 for auto, UPI" stays one spend. Bank SMS split only at blank lines. */
  const SEP = /\s*(?:,|;|\.(?!\d)|\n+|(?:^|\s)(?:and then|and|then|also|plus|aur|phir|appuram|apram|apparam|piragu|அப்புறம்|அப்றம்|பிறகு|மற்றும்|और|फिर|तथा)(?=\s|$))\s*/i;
  function splitMany(text, sms) {
    const raw = String(text || "").trim(); if (!raw) return [];
    if (!sms && /debited|credited|\ba\/c\b|\bvpa\b|avl\.? ?bal/i.test(raw)) sms = true;
    const LEAD = /^(?:and then|and|then|also|plus|aur|phir|appuram|apram|apparam|piragu|அப்புறம்|அப்றம்|பிறகு|மற்றும்|और|फिर|तथा)\s+/i;
    const bits = (sms ? raw.split(/\n\s*\n/) : raw.split(SEP)).map(s => (s || "").trim().replace(LEAD, ""));
    const has = s => (parse(s).amount || 0) >= 10;
    const out = [];
    for (const s0 of bits) { const s = (s0 || "").trim(); if (!s) continue;
      if (out.length && !has(s)) out[out.length - 1] += (sms ? "\n\n" : ", ") + s;
      else if (!out.length || has(s)) { if (out.length && !has(out[out.length - 1])) out[out.length - 1] += " " + s; else out.push(s); } }
    if (sms) return out.filter(Boolean);
    return out.flatMap(byNumbers).filter(Boolean);
  }
  /* No pauses or joining words: "200 Uber cash yesterday 50 chai". Cut at the numbers.
     Starts with a number: each number starts a spend. Starts with words: each number ends one. */
  function byNumbers(s) {
    const tok = s.split(/\s+/), num = /^(?:₹|rs\.?)?\d[\d,]*(?:\.\d+)?k?$/i, unit = /^(?:k|rs|rupees?|rupaye|lakh|lakhs|thousand|hundred)$/i;
    const mon = new RegExp("^(?:" + MON + ")[,.]?$", "i"), dt = /^\d{1,2}(?:st|nd|rd|th)?[,.]?$/i;
    const isDate = i => dt.test(tok[i]) && (mon.test(tok[i + 1] || "") || mon.test(tok[i - 1] || "") || /^of$/i.test(tok[i + 1] || "") || /^(?:on|the)$/i.test(tok[i - 1] || "") && +tok[i].replace(/\D/g, "") <= 31 && /^(?:the|on)$/i.test(tok[i - 1] || ""));
    const at = []; tok.forEach((w, i) => { const v = parseFloat(w.replace(/[^\d.]/g, "")) * (/k$/i.test(w) ? 1000 : 1); if (num.test(w) && !isDate(i) && (v >= 10 || unit.test(tok[i + 1] || ""))) at.push(i); });
    if (at.length < 2) return [s];
    const cuts = [];
    if (at[0] === 0) at.slice(1).forEach(i => cuts.push(i));
    else at.slice(0, -1).forEach(i => { let j = i + 1; while (j < tok.length && unit.test(tok[j])) j++; cuts.push(j); });
    const parts = []; let from = 0; cuts.forEach(c => { parts.push(tok.slice(from, c).join(" ")); from = c; }); parts.push(tok.slice(from).join(" "));
    const keep = []; parts.forEach(p => { if (keep.length && !((parse(p).amount || 0) >= 10)) keep[keep.length - 1] += " " + p; else keep.push(p); });
    if (keep.length > 1 && !((parse(keep[0]).amount || 0) >= 10)) keep.splice(0, 2, keep[0] + " " + keep[1]);
    return keep.filter(Boolean);
  }
  root.BoloParse = { parse, splitMany, CATEGORIES: ["Groceries", "Food", "Transport", "Shopping", "Bills", "Rent", "Health", "Fun", "Subscriptions", "IT & software", "Travel", "Family", "Investments", "Other", "Salary", "Refund", "Income"] };
  if (typeof module !== "undefined") module.exports = root.BoloParse;
})(typeof window !== "undefined" ? window : globalThis);
