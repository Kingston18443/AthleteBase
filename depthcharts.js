const depthChartDatabase = {};

function findDepthChart(teamId,sport,season){
  const key = sport+"|"+teamId+"|"+season;
  return depthChartDatabase[key] || null;
}

async function loadDepthChart(content,id,s,y){
  content.textContent="Loading depth chart...";

  const season=apiSeason(y,s);
  const custom=findDepthChart(id,s,y);

  let groups=custom?.depthCharts || [];

  if(!groups.length){
    const d=await opt(
      SITE+path(s)+"/teams/"+id+
      "/depthcharts?season="+season
    );

    const returned=Number(d.season?.year||0);

    if(returned===season ||
      (!returned && y===seasonYear())){
      groups=arr(d.depthCharts);
    }
  }

  content.innerHTML="<h2>"+
    esc(seasonLabel(y,s))+" Depth Chart</h2>";

  let count=0;

  groups.forEach(group=>{
    const card=document.createElement("div");
    card.className="card";

    const heading=document.createElement("h2");
    heading.textContent=group.name||"Depth Chart";
    card.append(heading);

    Object.entries(group.positions||{})
      .forEach(([key,pos])=>{

        const title=document.createElement("h3");
        title.textContent=
          pos.position?.displayName||key.toUpperCase();

        card.append(title);

        arr(pos.athletes).forEach(entry=>{
          const a=entry.athlete||entry;

          const name=a.displayName||a.fullName;
          if(!name)return;

          const b=document.createElement("button");
          b.className="card person";

          const photo=a.headshot?.href||
            "https://a.espncdn.com/i/headshots/"+
            s+"/players/full/"+a.id+".png";

          b.innerHTML=image(photo,"photo")+
            `<div>
            <h3>${esc(name)}</h3>
            <p>${image(logo(id),"logo")}
            ${esc(title.textContent)}</p>
            <p>Depth rank: ${esc(entry.rank)}</p>
            </div>`;

          b.disabled=!a.id;
          b.onclick=()=>openAthlete(a.id,s,a);

          card.append(b);
          count++;
        });
      });

    content.append(card);
  });

  if(!count){
    content.innerHTML+=
      "<p>No verified depth chart available.</p>";
  }

  if(custom?.source){
    const link=document.createElement("a");
    link.href=custom.source;
    link.textContent="View original depth chart";
    link.target="_blank";
    link.rel="noopener";
    content.append(link);
  }
}
const originalDepthLoader = loadDepthChart;

loadDepthChart = async function(content,id,s,y){
  await originalDepthLoader(content,id,s,y);

  if(!content.textContent.includes(
    "No verified depth chart available"
  ))return;

  if(s==="college-football"){
    const link=document.createElement("a");
    link.href="https://www.ourlads.com/ncaa-football-depth-charts/";
    link.target="_blank";
    link.rel="noopener";
    link.textContent="Browse published football depth charts";
    content.append(link);
  }

  const r=await opt(
    SITE+path(s)+"/teams/"+id+
    "/roster?season="+apiSeason(y,s)
  );

  const returned=Number(r.season?.year||r.seasonYear||0);

  if(returned&&returned!==apiSeason(y,s))return;
  if(!returned&&y!==seasonYear())return;

  const players=arr(r.athletes).flatMap(g=>
    Array.isArray(g.items)?g.items:[g]
  );

  if(!players.length)return;

  const groups={};

  players.forEach(p=>{
    const position=p.position?.displayName||
      p.position?.abbreviation||"Other";

    (groups[position]??=[]).push(p);
  });

  const heading=document.createElement("h2");
  heading.textContent="Roster by Position";
  content.append(heading);

  const note=document.createElement("p");
  note.textContent="Unranked roster — starters and backups are not confirmed.";
  content.append(note);

  Object.entries(groups).forEach(([position,players])=>{
    const card=document.createElement("div");
    card.className="card";

    const title=document.createElement("h2");
    title.textContent=position;
    card.append(title);

    players.sort((a,b)=>
      (a.displayName||a.fullName||"").localeCompare(
        b.displayName||b.fullName||""
      )
    ).forEach(p=>{
      const b=document.createElement("button");
      b.className="card person";

      b.innerHTML=image(p.headshot?.href,"photo")+
        `<div>
        <h3>${esc(p.displayName||p.fullName)}</h3>
        <p>#${esc(p.jersey)} · ${esc(classYear(p))}</p>
        <p>${esc(p.displayHeight)} · ${esc(p.displayWeight)}</p>
        </div>`;

      b.disabled=!p.id;
      b.onclick=()=>openAthlete(p.id,s,p);
      card.append(b);
    });

    content.append(card);
  });
};
