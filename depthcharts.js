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
