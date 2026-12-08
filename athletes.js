const ESPN = "https://site.web.api.espn.com/apis/";
const SITE = "https://site.api.espn.com/apis/site/v2/sports/";

const $ = id => document.getElementById(id);
const arr = x => Array.isArray(x) ? x : [];

function path(s) {
  return (s === "college-football"
    ? "football/" : "basketball/") + s;
}

function esc(v) {
  return String(v ?? "Unavailable")
    .replace(/[&<>"']/g, c => ({
      "&":"&amp;", "<":"&lt;",
      ">":"&gt;", '"':"&quot;",
      "'":"&#39;"
    }[c]));
}

async function get(url) {
  const r = await fetch(url);
  if (!r.ok) throw Error("HTTP " + r.status);
  return r.json();
}

async function opt(url) {
  try { return await get(url); }
  catch { return {}; }
}

function clean(name) {
  if (!name) return "Unavailable";
  if (!/^[a-z0-9-]+$/.test(name)) return name;
  return name.split("-").map(w =>
    ["utsa","ucla","usc","lsu","byu","ucf",
    "smu","tcu","unlv","vcu","uab","utep"]
    .includes(w) ? w.toUpperCase() :
    w === "uconn" ? "UConn" :
    w.charAt(0).toUpperCase() + w.slice(1)
  ).join(" ");
}

function logo(id) {
  return /^\d+$/.test(String(id))
    ? "https://a.espncdn.com/i/teamlogos/ncaa/500/"+id+".png"
    : "";
}

function image(url, cls) {
  if (!url || !url.startsWith("https://")) return "";
  return `<img class="${cls}" src="${esc(url)}"
    alt="" onerror="this.remove()">`;
}

function stat(name, value) {
  return `<div class="stat">${esc(name)}
    <b>${esc(value)}</b></div>`;
}

function classYear(a) {
  let v = a.experience?.displayValue ||
    a.experience?.name ||
    a.experience?.abbreviation ||
    a.classYear || a.year;

  if (typeof v !== "string") return "Unavailable";

  return ({
    freshman:"FR", sophomore:"SO",
    junior:"JR", senior:"SR",
    "redshirt freshman":"RS-FR",
    "redshirt sophomore":"RS-SO",
    "redshirt junior":"RS-JR",
    "redshirt senior":"RS-SR",
    graduate:"GR"
  })[v.toLowerCase()] || v;
}

function highSchool(a) {
  let h = a.highSchool || a.highschool ||
    a.highSchoolName;
  return typeof h === "string" ? h :
    h?.name || h?.displayName;
}

function table(headers, rows) {
  return `<div class="scroll"><table>
    <tr>${headers.map(h =>
      `<th>${esc(h)}</th>`).join("")}</tr>
    ${rows.map(r => `<tr>${r.map(v =>
      `<td>${v}</td>`).join("")}</tr>`).join("")}
    </table></div>`;
}

function teamLink(id, name, s, y) {
  let text = image(logo(id),"logo") + esc(clean(name));
  if (!/^\d+$/.test(String(id))) return text;
  return `<a href="?${esc(new URLSearchParams({
    sport:s, team:id, year:y
  }).toString())}">${text}</a>`;
}

function seasonYear() {
  let d = new Date();
  return d.getFullYear() - (d.getMonth()<6 ? 1:0);
}

async function searchAthletes() {
  let q = $("query").value.trim();
  let s = $("sport").value;
  let out = $("out");

  if (!q) {
    out.textContent = "Enter an athlete name.";
    return;
  }

  out.textContent = "Searching athletes...";

  try {
    let d = await get(ESPN+"search/v2?query="+
      encodeURIComponent(q)+"&limit=50");

    let players = arr(d.results)
      .filter(g=>g.type==="player")
      .flatMap(g=>arr(g.contents))
      .filter(p=>p.league===s ||
        (p.link?.web||"").includes("/"+s+"/"));

    out.replaceChildren();

    players.forEach(p=>{
      let id = (p.link?.web||"")
        .match(/\/id\/(\d+)/)?.[1];

      if (!id && /^\d+$/.test(String(p.id))) id=p.id;

      let b = document.createElement("button");
      b.className = "card person";
      b.innerHTML = image(p.image?.default,"photo")+
        `<div><h3>${esc(p.displayName)}</h3>
        <p>${esc(clean(p.subtitle))}</p></div>`;

      b.disabled = !id;
      b.onclick = ()=>openAthlete(id,s,p);
      out.append(b);
    });

    if (!players.length)
      out.textContent = "No matching athletes.";

  } catch(e) {
    out.textContent = "Search failed: "+e.message;
  }
}

async function athleteData(id,s) {
  let base = ESPN+"common/v3/sports/"+
    path(s)+"/athletes/"+id;

  let [bio,overview,stats,logs] = await Promise.all([
    opt(base),opt(base+"/overview"),
    opt(base+"/stats"),opt(base+"/gamelog")
  ]);

  return {
    a:bio.athlete||overview.athlete||bio,
    overview,stats,logs
  };
}

async function openAthlete(id,s,fallback={}) {
  let out=$("out");
  out.textContent="Loading athlete...";
  $("sport").value=s;

  history.replaceState(null,"","?"+
    new URLSearchParams({sport:s,player:id}));

  let {a,overview,stats,logs}=await athleteData(id,s);

  let name=a.displayName||a.fullName||
    fallback.displayName||"Athlete "+id;

  let t=a.team||{};
  let team=t.displayName||fallback.subtitle;
  let y=seasonYear();

  let roster=t.id ? await opt(
    SITE+path(s)+"/teams/"+t.id+
    "/roster?season="+(y+(s==="college-football"?0:1))
  ) : {};

  let rb=arr(roster.athletes)
    .flatMap(g=>Array.isArray(g.items)?g.items:[g])
    .find(p=>String(p.id)===String(id))||{};

  let core=await opt(
    "https://sports.core.api.espn.com/v2/sports/"+
    path(s)+"/leagues/"+s+"/athletes/"+id
  );

  let birth=a.birthPlace||rb.birthPlace||
    core.birthPlace||{};

  let hometown=[birth.city,birth.state,birth.country]
    .filter(Boolean).join(", ");

  let picture=a.headshot?.href||
    fallback.image?.default||
    "https://a.espncdn.com/i/headshots/"+s+
    "/players/full/"+id+".png";

  out.innerHTML=`<div class="card">
    ${image(picture,"large")}
    <h1>${esc(name)}</h1>
    <h2>${teamLink(t.id,team,s,y)}</h2>
    <div class="grid">
    ${stat("Position",a.position?.displayName||rb.position?.displayName)}
    ${stat("Jersey",a.jersey||rb.jersey)}
    ${stat("Height",a.displayHeight||rb.displayHeight)}
    ${stat("Weight",a.displayWeight||rb.displayWeight)}
    ${stat("Class",classYear(a)==="Unavailable"?classYear(rb):classYear(a))}
    ${stat("Hometown",hometown||a.hometown||rb.hometown)}
    ${stat("High School",highSchool(a)||highSchool(rb)||highSchool(core))}
    </div></div>`;

  let p={id:String(id),sport:s,name,team,photo:picture};

  if(typeof athleteActions==="function")
    athleteActions(out,p);

  let categories=arr(stats.categories||
    stats.statistics?.categories);

  let career=new Map();
  let tables="";

  categories.forEach(c=>{
    let rows=arr(c.statistics||c.seasons);
    let heads=arr(c.labels||c.names);
    let values=[];

    rows.forEach(r=>{
      let sy=Number(r.season?.year);
      let start=sy-(s==="college-football"?0:1);
      let tm=r.team||{};
      let tn=tm.displayName||tm.name||
        r.teamName||r.teamSlug;

      let season=s==="college-football"
        ? String(start)
        : start+"–"+String(start+1).slice(-2);

      let link=teamLink(tm.id||r.teamId,tn,s,start);

      if(sy&&tn) career.set(start+"|"+tn,{
        start,row:[esc(season),link,esc(classYear(r))]
      });

      if(Array.isArray(r.stats))
        values.push([
          esc(sy?season:r.displayName||"Career"),
          link,...r.stats.map(v=>esc(
            typeof v==="object"&&v
            ? v.displayValue??v.value:v))
        ]);
    });

    if(values.length&&heads.length)
      tables+=`<h3>${esc(c.displayName||c.name)}</h3>`+
        table(["Season","College",...heads],values);
  });

  let historyRows=[...career.values()]
    .sort((a,b)=>a.start-b.start).map(x=>x.row);

  out.insertAdjacentHTML("beforeend",
    `<div class="card"><h2>College Career</h2>
    ${historyRows.length?
      table(["Season","College","Class"],historyRows):
      "<p>Historical records unavailable.</p>"}
    </div>`);

  let q=overview.statistics||{};
  let summary=arr(q.splits).flatMap(r=>
    arr(r.stats).map((v,i)=>stat(
      (r.displayName||"")+" "+(q.labels?.[i]||""),
      typeof v==="object"&&v?v.displayValue??v.value:v
    ))).join("");

  out.insertAdjacentHTML("beforeend",
    `<div class="card"><h2>Statistics</h2>
    <div class="grid">${summary}</div>
    ${tables||(!summary?"<p>Unavailable.</p>":"")}
    </div>`);

  let gameRows=arr(logs.seasonTypes)
    .flatMap(t=>arr(t.categories))
    .flatMap(c=>arr(c.events))
    .filter(e=>Array.isArray(e.stats))
    .map(e=>[
      esc(logs.events?.[e.eventId]?.gameDate),
      esc(logs.events?.[e.eventId]?.opponent?.displayName),
      ...e.stats.map(v=>esc(v))
    ]);

  out.insertAdjacentHTML("beforeend",
    `<div class="card"><h2>Game Logs</h2>
    ${gameRows.length?table(
      ["Date","Opponent",...arr(logs.labels||logs.names)],
      gameRows):"<p>Unavailable.</p>"}</div>`);

  let links=["247sports.com","on3.com"].map(domain=>
    `<p><a target="_blank" rel="noopener"
    href="https://www.google.com/search?q=${encodeURIComponent(
      "site:"+domain+" "+name+" high school"
    )}">Find ${esc(name)} on ${domain}</a></p>`
  ).join("");

  out.insertAdjacentHTML("beforeend",
    `<div class="card"><h2>Recruiting Research</h2>
    ${links}<p>External research links.</p></div>`);
    }
// AthleteBase biography upgrade

const oldClassYear = classYear;

classYear = function(a) {
  let v = a.experience?.displayValue ||
    a.experience?.abbreviation ||
    a.experience?.name ||
    a.class?.displayName ||
    a.class?.name ||
    a.classYear ||
    a.academicYear ||
    a.year;

  if(typeof v === "string"){
    let text = v.toLowerCase().trim();

    let classes = {
      "freshman":"FR",
      "sophomore":"SO",
      "junior":"JR",
      "senior":"SR",
      "redshirt freshman":"RS-FR",
      "redshirt sophomore":"RS-SO",
      "redshirt junior":"RS-JR",
      "redshirt senior":"RS-SR",
      "graduate student":"GR",
      "graduate":"GR"
    };

    return classes[text] || v;
  }

  return oldClassYear(a);
};

highSchool = function(a){
  let h = a.highSchool ||
    a.highschool ||
    a.highSchoolName ||
    a.education?.highSchool ||
    a.preCollege?.highSchool;

  return typeof h === "string"
    ? h
    : h?.name || h?.displayName;
};

const previousAthleteData = athleteData;

athleteData = async function(id,s){
  let d = await previousAthleteData(id,s);

  let core = await opt(
    "https://sports.core.api.espn.com/v2/sports/"+
    path(s)+"/leagues/"+s+"/athletes/"+id
  );

  core = core.athlete || core;

  let a = d.a || {};

  d.a = {
    ...core,
    ...a,
    experience: a.experience || core.experience,
    classYear: a.classYear || core.classYear,
    highSchool: highSchool(a) || highSchool(core),
    birthPlace: a.birthPlace || core.birthPlace,
    hometown: a.hometown || core.hometown
  };

  return d;
};
// Clickable high school research links

const previousOpenAthlete = openAthlete;

openAthlete = async function(id,s,fallback={}){
  await previousOpenAthlete(id,s,fallback);

  const out = $("out");
  const heading = out.querySelector("h1");

  if(!heading)return;

  const name = heading.textContent.trim();

  out.querySelectorAll(".stat").forEach(card=>{
    if(!card.textContent.toLowerCase().includes("high school"))return;

    const value = card.querySelector("b");

    if(!value || value.textContent.trim()!=="Unavailable")return;

    value.replaceChildren();

    ["247Sports","On3"].forEach(source=>{
      const domain = source==="On3"
        ?"on3.com":"247sports.com";

      const link = document.createElement("a");

      link.href = "https://www.google.com/search?q="+
        encodeURIComponent("site:"+domain+" "+name+" high school");

      link.textContent = source+" ↗";
      link.target = "_blank";
      link.rel = "noopener";
      link.style.display = "block";
      link.style.marginTop = "8px";

      value.append(link);
    });
  });
};
const databaseAthleteData = athleteData;

athleteData = async function(id,s){
  const d = await databaseAthleteData(id,s);

  const name = d.a.displayName || d.a.fullName || "";

  if(typeof findHighSchool === "function"){
    const hs = findHighSchool(name,s);

    if(hs){
      d.a.highSchool = hs.school;
    }
  }

  return d;
};
