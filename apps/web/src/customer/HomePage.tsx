import { useState } from 'react';
import { Icon } from '../components/Icon';
import { NoticeDialog } from '../components/NoticeDialog';
import promo from '../assets/instahelp.png';
import { BookingPanel } from './BookingPanel';

const categories = [
  ['InstaHelp by UC','clean','32 mins'],["Women's Salon & Spa",'spa','44 mins'],
  ["Men's Salon & Massage",'user','44 mins'],['Cleaning & Pest Control','clean','54 mins'],
  ['Wall Panels','wall',''],['Painting & Upgrade','paint',''],['AC & Appliance Repair','ac','25 mins'],
  ['Electrician, Plumber & Carpenter','tools','25 mins'],
];
const native = [['Native Water Purifier','drop'],['Native Smart Lock','lock'],['Native Air Conditioner','ac']];

export function HomePage() {
  const [notice, setNotice] = useState<string | null>(null);
  if (new URLSearchParams(window.location.search).get('book') === 'ac-service') return <BookingPanel />;
  return <main id="main" className="home-page">
    <h1 className="sr-only">Home services at your doorstep</h1>
    <section className="home-hero" aria-label="Services and promises">
      <div className="service-grid-card"><div className="service-grid">{categories.map(([label, icon, eta]) =>
        <button className="service-tile" key={label} onClick={() => label === 'AC & Appliance Repair' ? window.location.assign('/uc?book=ac-service') : setNotice('This service is shown for the UC layout reference. Only AC service & repair is included in the demo.')}>
          <span className="service-art"><Icon name={icon ?? 'ac'} size={32} />{eta && <small title="Illustrative reference timing; not live availability">{eta}</small>}</span><span>{label}</span>
        </button>)}</div>
        <h2>Native Smart Products</h2><div className="service-grid native-grid">{native.map(([label, icon]) => <button className="service-tile" key={label} onClick={() => setNotice('Smart products are part of the visual reference and are not sold in this demo.')}><span className="service-art"><Icon name={icon ?? 'ac'} size={32} />{label === 'Native Air Conditioner' && <small className="new-badge">New</small>}</span><span>{label}</span></button>)}</div>
      </div>
      <div className="home-right"><div className="promo-banner"><div><h2>InstaHelp</h2><p>2-visit pack at just ₹33/visit</p><strong>85% OFF</strong><small>Illustrative promotion</small></div><img src={promo} alt="InstaHelp home cleaning illustration from supplied wireframe" /></div>
        <section className="promises"><h2><Icon name="shield" size={28} /> Our promises</h2><ul>{['Trained & experienced professionals','Vetted & background-verified','Transparent & fixed pricing','Unconditional warranty on all repair jobs'].map((item) => <li key={item}><Icon name="check" /><span>{item}</span></li>)}</ul><small>Reference content for this project prototype.</small></section>
      </div>
    </section>
    <section className="spotlight"><h2>In the spotlight</h2><div className="spotlight-grid">{[
      ['Kitchen cleaning','Big meals. Clean kitchen.','clean'],['Wall panels','A beautiful fix for damp walls','wall'],['Painting & waterproofing','Fresh look. Lasting finish.','paint'],
    ].map(([label, title, icon], index) => <article className={`spotlight-card spotlight-${index}`} key={label}><div><small>{index === 1 && <span className="trending">Trending</span>}{label}</small><h3>{title}</h3><button className="button dark" onClick={() => setNotice('This promotion is illustrative. No purchase or service request will be made.')}>View service</button></div><Icon name={icon ?? 'ac'} size={70} /></article>)}</div></section>
    {notice && <NoticeDialog title="Project demo" message={notice} onClose={() => setNotice(null)} />}
  </main>;
}
