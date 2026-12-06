import { useState } from "react";
import { ProductPreviewSection } from "../../HireFitSections.jsx";
import { trackActivationEvent } from "../../utils/activationEvents.js";

const KEYS = ["snapshot", "direction", "gaps", "move"];
const LABELS = {
  TR: ["Career Snapshot", "Rol Yönü", "Kanıt Açıkları", "Sonraki Hamle"],
  EN: ["Career Snapshot", "Role Direction", "Evidence Gaps", "Next Best Move"],
};

export function PublicProductDemo({ lang, navigate }) {
  const [active, setActive] = useState(0);
  const tr = lang === "TR";
  const labels = LABELS[tr ? "TR" : "EN"];
  // Reuses the approved illustrative profile in ProductPreviewSection. No scores or live analysis.
  const examples = tr ? [
    null,
    ["Strategy & Operations Intern", "Ürün, analiz ve proje üretimi kanıtları bu rol yönünü destekliyor.", "Bu bir örnek yönlendirmedir; gerçek öneriler kendi kariyer hafızana göre değişir."],
    ["Paydaş etkisi", "Kararlarının kimleri ve nasıl etkilediği henüz yeterince görünür değil.", "Bilgi eksikliği, yetkinliğin olmadığı anlamına gelmez. Önce gerçek bir örneğini görünür kıl."],
    ["Bir projene ölçülebilir paydaş etkisi ekle.", "Projendeki sorumluluğunu ve doğrulayabildiğin sonucu açıkla.", "Bir metrik yoksa uydurma. Somut çıktı, karar veya geri bildirim kullan."],
  ] : [
    null,
    ["Strategy & Operations Intern", "Product, analysis and project-building evidence supports this direction.", "This is an illustrative direction; real recommendations depend on your own Career Memory."],
    ["Stakeholder impact", "Who your decisions affected, and how, is not yet clear.", "Missing information does not mean missing ability. Make a real example visible first."],
    ["Add measurable stakeholder impact to one project.", "Explain your responsibility and an outcome you can substantiate.", "Do not invent a metric. Use a concrete deliverable, decision or feedback instead."],
  ];
  const select = (index, focus = false) => {
    setActive(index);
    trackActivationEvent("product_demo_interacted", { source: "landing_demo", mode: KEYS[index], lang });
    if (focus) document.getElementById("hf-demo-tab-" + KEYS[index])?.focus();
  };
  return <section id="product-demo" className="hf-experience hf-public-demo" aria-labelledby="hf-demo-title">
    <header className="hf-experience-heading">
      <p className="hf-experience-eyebrow">{tr ? "OKUMAK YERİNE DENE" : "EXPLORE THE PRODUCT"}</p>
      <h2 id="hf-demo-title">{tr ? "Bir profilden, net bir sonraki adıma." : "From a profile to a clear next step."}</h2>
      <p>{tr ? "Giriş yapmadan örnek akışı keşfet. Yeni bir analiz oluşturulmaz." : "Explore the example without signing in. No new analysis is generated."}</p>
      <p className="hf-demo-disclosure">{tr ? "Örnek profil · Tamamı demo içeriğidir; canlı kullanıcı verisi değildir." : "Sample profile · All content is illustrative, not live user data."}</p>
    </header>
    <div className="hf-demo-tabs" role="tablist" aria-label={tr ? "Ürün demosu" : "Product demo"}>
      {labels.map((label, i) => <button key={KEYS[i]} id={"hf-demo-tab-" + KEYS[i]} type="button"
        role="tab" aria-selected={active === i} aria-controls="hf-demo-panel" tabIndex={active === i ? 0 : -1}
        onClick={() => select(i)} onKeyDown={event => {
          let next;
          if (event.key === "ArrowRight") next = (i + 1) % 4;
          if (event.key === "ArrowLeft") next = (i + 3) % 4;
          if (event.key === "Home") next = 0;
          if (event.key === "End") next = 3;
          if (next !== undefined) { event.preventDefault(); select(next, true); }
        }}>{label}</button>)}
    </div>
    <div id="hf-demo-panel" role="tabpanel" tabIndex={0} aria-labelledby={"hf-demo-tab-" + KEYS[active]}>
      {active === 0 ? <ProductPreviewSection lang={lang} navigate={navigate} compact /> :
        <div className="hf-demo-reading"><p className="hf-experience-eyebrow">{labels[active]}</p>
          <h3>{examples[active][0]}</h3><p>{examples[active][1]}</p>
          <aside>{examples[active][2]}</aside>
          <button type="button" className="hf-btn-secondary" onClick={() => select(0)}>{tr ? "Profilin tamamını gör" : "View the full snapshot"}</button>
        </div>}
    </div>
  </section>;
}

export function IntelligenceFlow({ lang, children }) {
  const [stage, setStage] = useState(0);
  const tr = lang === "TR";
  const stages = tr ? [
    ["Kariyer girdilerin", "Deneyim · Hedef roller · Yetkinlikler", "Kariyer Keşfi cevapların ve varsa CV kanıtların, kişisel bağlamı oluşturur. Başvuru doğrulamasında iş ilanı da kullanılır."],
    ["Birlikte değerlendirme", "Rol sinyalleri · Kanıtlar · Başvuru uyumu", "Mevcut kurallar ve puanlama katmanları, ilgili akışlarda yapay zekâ destekli yorumlarla birleşir. Eksik bilgiler kesin bir yargı değildir."],
    ["Uygulanabilir karar desteği", "Rol yönü · Kritik açık · Sonraki hamle", "Career Snapshot, açıklamalı öneriler ve haftalık hamle ile neye odaklanacağını görürsün. İşe alım sonucu garanti edilmez."],
  ] : [
    ["Your career inputs", "Experience · Target roles · Skills", "Career Discovery answers and available CV evidence establish your context. Application validation also uses a job description."],
    ["Considered together", "Role signals · Evidence · Application fit", "Existing rules and scoring layers combine with AI-assisted interpretation where used. Missing information is not a definitive judgment."],
    ["Actionable decision support", "Role direction · Critical gap · Next move", "Career Snapshot, explained recommendations and a weekly action help you choose a focus. Hiring outcomes are not guaranteed."],
  ];
  return <section className="hf-experience hf-intelligence-flow" aria-labelledby="hf-engine-title">
    <header className="hf-experience-heading"><p className="hf-experience-eyebrow">{tr ? "HIREFIT NASIL DÜŞÜNÜR?" : "HOW HIREFIT WORKS WITH YOUR EVIDENCE"}</p>
      <h2 id="hf-engine-title">{tr ? "Genel tavsiye değil. Bağlamına dayalı karar desteği." : "Not generic advice. Decisions grounded in your context."}</h2></header>
    <div className="hf-engine-stages">{stages.map(([title, subtitle], i) =>
      <button key={title} type="button" aria-pressed={stage === i} aria-controls="hf-engine-detail" onClick={() => {
        setStage(i); trackActivationEvent("product_demo_interacted", { source: "landing_engine", mode: String(i), lang });
      }}><span>{String(i + 1).padStart(2, "0")}</span><strong>{title}</strong><small>{subtitle}</small></button>)}</div>
    <p id="hf-engine-detail" className="hf-engine-detail" aria-live="polite">{stages[stage][2]}</p>
    <details className="hf-feature-disclosure"><summary>{tr ? "Ürün katmanlarını ve karar dilini keşfet" : "Explore the product layers and decision language"}</summary>{children}</details>
  </section>;
}

export function AudienceSection({ lang }) {
  const tr = lang === "TR";
  const items = tr ? [
    ["Üniversite öğrencileri", "Ders, proje ve deneyimlerini kariyer yönleriyle ilişkilendir. Bir sonraki gelişim adımını seç."],
    ["Yeni mezunlar", "CV'ndeki kanıtları hedeflediğin rolle karşılaştır. Başvurudan önce neyi netleştirmen gerektiğini gör."],
    ["Kariyerinde yeni bir adım arayanlar", "Aktarılabilir yetkinliklerini görünür kıl; terfi ve zam görüşmelerine Career Companion ile hazırlan."],
  ] : [
    ["University students", "Connect coursework, projects and experience with career directions. Choose your next development step."],
    ["Recent graduates", "Compare your CV evidence with a target role. See what needs to be clearer before applying."],
    ["Professionals planning their next step", "Make transferable skills visible and prepare for promotion or raise conversations with Career Companion."],
  ];
  return <section className="hf-experience hf-audiences" aria-labelledby="hf-audience-title">
    <h2 id="hf-audience-title">{tr ? "Kariyerinin farklı aşamalarında, aynı ihtiyaç: netlik." : "Different career stages. One need: clarity."}</h2>
    <div>{items.map(([title, body]) => <article key={title}><h3>{title}</h3><p>{body}</p></article>)}</div>
  </section>;
}
