"""Arabic right-to-left edition of ../blade-configurator/index.html, prices in Saudi riyals.

Same 3D model, same option tables and the same price logic; only the words, the direction and the
currency change. Sample prices are converted with one factor (SAR = 4 x the sample EUR figure).
"""
import re
import sys
from pathlib import Path

HERE = Path(__file__).parent
SRC = HERE.parent / "blade-configurator" / "index.html"

REPL = [
    ('<html lang="en">', '<html lang="ar" dir="rtl">'),
    ("<title>Blade Configurator Demo</title>", "<title>صمّم مضرب تنس الطاولة</title>"),
    ('<meta name="description" content="A live 3D table tennis blade configurator: real-time materials, price and weight calculated from the model, and high-resolution product renders.">',
     '<meta name="description" content="صمّم مضرب تنس الطاولة ثلاثي الأبعاد مباشرة في المتصفح: الخامات تتغير أمامك، والسعر والوزن محسوبان من النموذج، وصورة منتج بدقة عالية للكتالوج.">'),
    ('<h1>Blade Configurator</h1><p>Demo for a project brief. <span class="hint">Drag to rotate, scroll or pinch to zoom.</span></p>',
     '<h1>صمّم مضربك</h1><p>اختر الخشب والطبقات والمقبض والتشطيب، وشاهد المضرب يتغير أمامك. <span class="hint">اسحب للتدوير، واستخدم العجلة أو إصبعين للتكبير.</span></p>'),
    ('id="share" type="button">Copy link</button>', 'id="share" type="button">نسخ الرابط</button>'),
    ('aria-label="Camera views"', 'aria-label="زوايا العرض"'),
    ('aria-pressed="true" type="button">Hero</button>', 'aria-pressed="true" type="button">رئيسي</button>'),
    ('aria-pressed="false" type="button">Front</button>', 'aria-pressed="false" type="button">أمامي</button>'),
    ('aria-pressed="false" type="button">Back</button>', 'aria-pressed="false" type="button">خلفي</button>'),
    ('aria-pressed="false" type="button">Plies</button>', 'aria-pressed="false" type="button">الطبقات</button>'),
    ('aria-pressed="false" type="button">Handle</button>', 'aria-pressed="false" type="button">المقبض</button>'),
    ('id="spin" aria-pressed="false" type="button">Turntable</button>', 'id="spin" aria-pressed="false" type="button">دوران</button>'),
    ('<b id="price">€0</b><small>Price</small>', '<b id="price">0 ر.س</b><small>السعر</small>'),
    ('<b id="weight">0 g</b><small>Est. weight</small>', '<b id="weight">0 جم</b><small>الوزن التقريبي</small>'),
    ('<b id="thick">0 mm</b><small>Blade thickness</small>', '<b id="thick">0 مم</b><small>سُمك المضرب</small>'),
    ('type="button">Render 3000 px<span class="long"> image</span></button>', 'type="button">صورة 3000 بكسل<span class="long"> للكتالوج</span></button>'),
    ('class="primary" type="button">Add to cart</button>', 'class="primary" type="button">أضف إلى السلة</button>'),
    ("<h2>What the cart line receives</h2>", "<h2>ما يصل إلى سلة المتجر</h2>"),
    ("Nothing is sold on this demo. On a live shop these fields become a WooCommerce cart item, and the server recalculates price and weight before checkout so a browser cannot change them.",
     "لا بيع هنا. في المتجر الحقيقي تصبح هذه الحقول بندًا في سلة WooCommerce، ويعيد الخادم حساب السعر والوزن قبل الدفع حتى لا يغيّرهما المتصفح."),
    ('<form method="dialog" class="row"><button>Close</button></form>', '<form method="dialog" class="row"><button>إغلاق</button></form>'),
    ("<h2>Catalog render</h2>", "<h2>صورة الكتالوج</h2>"),
    ('alt="The configured blade rendered on a transparent background"', 'alt="المضرب بتصميمك على خلفية شفافة"'),
    ('id="shotSave" download>Save PNG</a><form method="dialog"><button>Close</button></form>', 'id="shotSave" download>حفظ PNG</a><form method="dialog"><button>إغلاق</button></form>'),
    ("name:'Limba',", "name:'ليمبا',"), ("name:'Koto',", "name:'كوتو',"), ("name:'Hinoki',", "name:'هينوكي',"),
    ("name:'Walnut',", "name:'جوز',"), ("name:'Ebony',", "name:'أبنوس',"),
    ("name:'5-ply wood',", "name:'5 طبقات خشب',"), ("name:'7-ply stiff',", "name:'7 طبقات صلبة',"), ("name:'5 + 2 carbon',", "name:'5 خشب + 2 كربون',"),
    ("{name:'Flared',price:0}", "{name:'مخروطي',price:0}"), ("{name:'Straight',price:0}", "{name:'مستقيم',price:0}"), ("{name:'Anatomic',price:4}", "{name:'تشريحي',price:4}"),
    ("name:'Natural oil',", "name:'زيت طبيعي',"), ("name:'Satin seal',", "name:'ورنيش ساتان',"), ("name:'High gloss',", "name:'لامع',"),
    ("name:'Bare blade',", "name:'بدون مطاط',"), ("name:'Red / Black',", "name:'أحمر / أسود',"), ("name:'Black / Red',", "name:'أسود / أحمر',"),
    ("name:'None',", "name:'بدون',"), ("name:'Brass',", "name:'نحاسية',"), ("name:'Black',", "name:'سوداء',"),
    ("document.getElementById('price').textContent = '€' + Math.round(f.price);",
     "document.getElementById('price').textContent = Math.round(f.price * SAR).toLocaleString('en-US') + ' ر.س';"),
    ("document.getElementById('weight').textContent = Math.round(f.grams) + ' g';",
     "document.getElementById('weight').textContent = Math.round(f.grams) + ' جم';"),
    ("document.getElementById('thick').textContent = f.mm.toFixed(1) + ' mm';",
     "document.getElementById('thick').textContent = f.mm.toFixed(1) + ' مم';"),
    ("e.textContent = '+€' + cost;", "e.textContent = '+' + Math.round(cost * SAR) + ' ر.س';"),
    ("group('Face veneer',", "group('خشب الوجه',"), ("group('Core layup',", "group('طبقات القلب',"),
    ("group('Handle shape',", "group('شكل المقبض',"), ("group('Handle wood',", "group('خشب المقبض',"),
    ("group('Finish',", "group('التشطيب',"), ("group('Rubber preview, front / back',", "group('المطاط، أمام / خلف',"),
    ("group('Handle badge',", "group('شارة المقبض',"),
    ('<legend><label for="engrave">Laser engraving</label><span>+€9</span></legend>',
     '<legend><label for="engrave">حفر بالليزر</label><span>+36 ر.س</span></legend>'),
    ('<p class="note">Up to 16 characters, along the handle.</p>', '<p class="note">حتى 16 حرفًا على طول المقبض.</p>'),
    ("price_eur:Math.round(f.price),", "price_sar:Math.round(f.price * SAR),"),
    ("b.textContent = 'Link copied';", "b.textContent = 'تم نسخ الرابط';"),
    ("b.textContent = 'Copy from the address bar';", "b.textContent = 'انسخ الرابط من شريط العنوان';"),
    ("setTimeout(() => { b.textContent = 'Copy link'; }, 1800);", "setTimeout(() => { b.textContent = 'نسخ الرابط'; }, 1800);"),
    ("const WOODS = {", "const SAR = 4; // sample prices are EUR figures; shown in riyals\nconst WOODS = {"),
    ('<input id="engrave" type="text" maxlength="16" autocomplete="off">',
     '<input id="engrave" type="text" maxlength="16" autocomplete="off" dir="auto">'),
    ("d.textContent = 'This demo needs WebGL, which is turned off or unavailable in this browser.';",
     "d.textContent = 'هذا العرض يحتاج WebGL، وهو مغلق أو غير متاح في هذا المتصفح.';"),
    ("setAttribute('aria-label', '3D preview of the configured blade')",
     "setAttribute('aria-label', 'معاينة ثلاثية الأبعاد للمضرب بتصميمك')"),
    ("btn.textContent = 'Rendering…';", "btn.textContent = 'جارٍ التجهيز…';"),
    ("`${size} × ${size} px PNG, transparent background, ${(blob.size / 1048576).toFixed(1)} MB. This is the view on screen, rendered again at catalog size.`",
     "`صورة PNG بخلفية شفافة، ${size} × ${size} بكسل، ${(blob.size / 1048576).toFixed(1)} ميجابايت. هي الزاوية المعروضة نفسها، مرسومة من جديد بمقاس الكتالوج.`"),
]
DISCLOSE = ('<p class="disclose" id="disclose">نموذج للعرض: الشكل والخشب هنا مولّدان بالبرمجة، وفي المشروع الحقيقي نعتمد ملفات CAD '
            'الخاصة بكم وصور خاماتكم. الأسعار والكثافات أمثلة، والوزن يُحسب مباشرة من النموذج.</p>')
# The source places the title, the view buttons and the link button with physical left/right;
# in a right-to-left page they swap sides, and the panel border moves to the panel's inner edge.
RTL_CSS = """  body{font-family:'Segoe UI',Tahoma,system-ui,sans-serif}
  .brand{left:auto;right:24px}
  .views{left:auto;right:24px}
  .tool{right:auto;left:20px}
  aside{border-left:0;border-right:1px solid var(--line)}
  pre{direction:ltr;text-align:left}
  @media (max-width:860px){
    .brand{left:auto;right:16px}.tool{right:auto;left:16px}
    .views{left:16px;right:16px}
    aside{border-right:0}
  }
"""


def main():
    html = SRC.read_text(encoding="utf-8")
    for old, new in REPL:
        n = html.count(old)
        if n != 1:
            sys.exit(f"expected one match, found {n}: {old[:80]}")
        html = html.replace(old, new)
    html, n = re.subn(r'<p class="disclose" id="disclose">.*?</p>', DISCLOSE, html, count=1, flags=re.S)
    if n != 1:
        sys.exit("disclose paragraph not found")
    html = html.replace("</style>", RTL_CSS + "</style>", 1)
    (HERE / "index.html").write_text(html, encoding="utf-8")
    left = [w for w in ("Copy link", "Add to cart", "Price<", "Face veneer", "€") if w in html]
    print("index.html", len(html.encode("utf-8")), "bytes; English left:", left)


if __name__ == "__main__":
    main()
