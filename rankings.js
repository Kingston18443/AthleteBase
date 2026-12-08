async function loadRankings(){
  let s=$("sport").value;
  let out=$("out");
  let y=seasonYear();

  out.textContent="Loading rankings...";

  let base=SITE+path(s);

  let urls=[
    base+"/rankings",
    base+"/rankings?season="+apiSeason(y,s),
    ESPN+"v2/sports/"+path(s)+"/rankings"
  ];

  let polls=[];

  for(let url of urls){
    let d=await opt(url);
    polls=arr(d.rankings);
    if(polls.some(p=>arr(p.ranks).length))break;
  }

  out.innerHTML="<h1>College Rankings</h1>";

  let count=0;

  polls.forEach(p=>{
    let ranks=arr(p.ranks);
    if(!ranks.length)return;

    let rows=ranks.map(r=>[
      esc(r.current??r.rank),
      teamLink(
        r.team?.id,
        r.team?.displayName||r.team?.name,
        s,y
      ),
      esc(r.recordSummary),
      esc(r.points),
      esc(r.previous)
    ]);

    out.insertAdjacentHTML("beforeend",
      `<div class="card">
      <h2>${esc(p.name||p.shortName)}</h2>
      <p>${esc(p.date||"")}</p>
      ${table(
        ["Rank","College","Record","Points","Previous"],
        rows
      )}
      </div>`);

    count++;
  });

  if(!count){
    out.innerHTML+="<p>No rankings returned by the provider.</p>";
  }
}

async function getStandings(s,y){
  let base="https://site.api.espn.com/apis/v2/sports/"
    +path(s)+"/standings";

  let group=s==="college-football"?80:50;

  let urls=[
    base+"?season="+apiSeason(y,s)+
      "&group="+group+"&type=by-conference",
    base+"?season="+apiSeason(y,s)+
      "&group="+group,
    base+"?season="+apiSeason(y,s)
  ];

  function collect(d){
    let groups=[];

    function walk(c){
      let entries=arr(c.standings?.entries);

      if(entries.length){
        groups.push({
          name:c.name||c.abbreviation||"Standings",
          entries
        });
      }

      arr(c.children).forEach(walk);
    }

    walk(d);
    return groups;
  }

  let best=[];

  for(let url of urls){
    let d=await opt(url);
    let groups=collect(d);

    if(groups.length>best.length)
      best=groups;
  }

  return best;
}

function record(entry,names){
  let item=arr(entry.stats).find(
    x=>names.includes(x.name)
  );

  return item?.displayValue??
    item?.summary??item?.value??"—";
}

async function loadStandings(){
  let s=$("sport").value;
  let out=$("out");
  let y=seasonYear();

  out.innerHTML="<h1>Conference Standings</h1>";

  let picker=document.createElement("select");

  for(let i=y;i>=2000;i--){
    let o=document.createElement("option");
    o.value=i;
    o.textContent=seasonLabel(i,s);
    picker.append(o);
  }

  let content=document.createElement("div");

  out.append(picker,content);

  async function render(){
    let selected=Number(picker.value);

    content.textContent="Loading standings...";

    let groups=await getStandings(s,selected);

    if(Number(picker.value)!==selected)return;

    content.replaceChildren();

    groups.forEach(g=>{
      let rows=g.entries.map(e=>[
        teamLink(
          e.team?.id,
          e.team?.displayName,
          s,selected
        ),
        esc(record(e,[
          "overall","overallRecord"
        ])),
        esc(record(e,[
          "vsconf","conference","conferenceRecord"
        ])),
        esc(record(e,["Home","home"])),
        esc(record(e,["Road","road","away"])),
        esc(record(e,["streak"]))
      ]);

      content.insertAdjacentHTML("beforeend",
        `<div class="card">
        <h2>${esc(g.name)}</h2>
        ${table([
          "College","Overall","Conference",
          "Home","Away","Streak"
        ],rows)}
        </div>`);
    });

    if(!groups.length){
      content.textContent=
        "Standings unavailable for this season.";
    }
  }

  picker.onchange=render;
  render();
}

async function loadConferences(){
  let s=$("sport").value;
  let out=$("out");
  let y=seasonYear();

  out.textContent="Loading conferences...";

  let groups=await getStandings(s,y);

  out.innerHTML="<h1>College Conferences</h1>";

  groups.sort((a,b)=>
    a.name.localeCompare(b.name)
  ).forEach(g=>{
    let card=document.createElement("div");
    card.className="card";

    let b=document.createElement("button");
    b.textContent=g.name+
      " ("+g.entries.length+" teams)";

    let list=document.createElement("div");
    list.hidden=true;

    g.entries.forEach(e=>{
      let t=e.team||{};

      let p=document.createElement("p");

      p.innerHTML=teamLink(
        t.id,t.displayName,s,y
      );

      list.append(p);
    });

    b.onclick=()=>list.hidden=!list.hidden;

    card.append(b,list);
    out.append(card);
  });

  if(!groups.length){
    out.innerHTML+="<p>Conferences unavailable.</p>";
  }
}
