function seasonLabel(y,s){
  return s==="college-football"
    ? String(y)
    : y+"–"+String(y+1).slice(-2);
}

function apiSeason(y,s){
  return y+(s==="college-football"?0:1);
}

async function loadTeams(){
  let s=$("sport").value;
  let out=$("out");
  out.textContent="Loading college teams...";

  try{
    let d=await get(SITE+path(s)+"/teams?limit=1000");

    let teams=arr(d.sports)
      .flatMap(x=>arr(x.leagues))
      .flatMap(x=>arr(x.teams))
      .map(x=>x.team||x)
      .sort((a,b)=>a.displayName.localeCompare(b.displayName));

    out.innerHTML="<h1>College Teams</h1>";

    let input=document.createElement("input");
    input.placeholder="Search college teams...";

    let list=document.createElement("div");
    out.append(input,list);

    function render(){
      list.replaceChildren();

      teams.filter(t=>
        clean(t.displayName).toLowerCase()
        .includes(input.value.toLowerCase())
      ).forEach(t=>{
        let b=document.createElement("button");
        b.className="card person";

        b.innerHTML=image(
          t.logos?.[0]?.href||logo(t.id),"logo"
        )+`<div><h3>${esc(clean(t.displayName))}</h3>
        <p>View team and rosters</p></div>`;

        b.onclick=()=>openTeam(
          t.id,s,seasonYear(),t.displayName
        );

        list.append(b);
      });
    }

    input.oninput=render;
    render();

    if(!teams.length)
      list.textContent="Teams unavailable.";

  }catch(e){
    out.textContent="Teams unavailable: "+e.message;
  }
}

async function openTeam(id,s,y,name=""){
  let out=$("out");
  $("sport").value=s;
  y=Number(y)||seasonYear();

  history.replaceState(null,"","?"+
    new URLSearchParams({sport:s,team:id,year:y}));

  out.textContent="Loading team...";

  let base=SITE+path(s)+"/teams/"+id;
  let season=apiSeason(y,s);

  let [info,roster]=await Promise.all([
    opt(base),
    opt(base+"/roster?season="+season)
  ]);

  let t=info.team||{};
  name=clean(t.displayName||name||"College "+id);

  out.innerHTML=`<div class="card">
    ${image(t.logos?.[0]?.href||logo(id),"large")}
    <h1>${esc(name)}</h1>
    <p>${esc(seasonLabel(y,s))} Season</p>
    </div>`;

  let picker=document.createElement("select");

  for(let i=seasonYear();i>=1990;i--){
    let o=document.createElement("option");
    o.value=i;
    o.textContent=seasonLabel(i,s);
    picker.append(o);
  }

  picker.value=y;
  picker.onchange=()=>openTeam(
    id,s,Number(picker.value),name
  );

  out.append(picker);

  let controls=document.createElement("div");
  controls.className="actions";

  let content=document.createElement("div");
  out.append(controls,content);

  function tab(title,fn){
    let b=document.createElement("button");
    b.textContent=title;
    b.onclick=fn;
    controls.append(b);
  }

  tab("Roster",showRoster);
  tab("Depth Chart",showDepth);

  tab("Schedule",()=>{
    if(typeof teamSchedule==="function")
      teamSchedule(content,id,s,y);
    else content.textContent="Schedule module pending.";
  });

  tab("Team Info",()=>{
    content.innerHTML=`<div class="card">
      <h2>Team Information</h2>
      <div class="grid">
      ${stat("College",name)}
      ${stat("Mascot",t.name)}
      ${stat("Abbreviation",t.abbreviation)}
      ${stat("Conference",t.conference?.name)}
      </div></div>`;
  });

  function showRoster(){
    content.innerHTML=`<h2>
      ${esc(seasonLabel(y,s))} Roster</h2>`;

    let returned=Number(
      roster.season?.year||roster.seasonYear||0
    );

    if(returned&&returned!==season){
      content.innerHTML+="<p>Returned season does not match.</p>";
      return;
    }

    if(y!==seasonYear()&&!returned){
      content.innerHTML+="<p>Historical roster season cannot be verified.</p>";
      return;
    }

    let players=arr(roster.athletes)
      .flatMap(g=>Array.isArray(g.items)?g.items:[g]);

    let search=document.createElement("input");
    search.placeholder="Search roster...";

    let position=document.createElement("select");
    position.innerHTML='<option value="">All Positions</option>';

    [...new Set(players.map(p=>
      p.position?.abbreviation
    ).filter(Boolean))].sort().forEach(p=>{
      let o=document.createElement("option");
      o.textContent=p;
      position.append(o);
    });

    let classes=document.createElement("select");
    classes.innerHTML='<option value="">All Classes</option>';

    [...new Set(players.map(classYear))]
      .sort().forEach(c=>{
        let o=document.createElement("option");
        o.textContent=c;
        classes.append(o);
      });

    let list=document.createElement("div");

    content.append(search,position,classes,list);

    function render(){
      list.replaceChildren();

      players.filter(p=>
        (p.displayName||p.fullName||"")
        .toLowerCase().includes(search.value.toLowerCase())&&
        (!position.value||
          p.position?.abbreviation===position.value)&&
        (!classes.value||
          classYear(p)===classes.value)
      ).forEach(p=>{
        let b=document.createElement("button");
        b.className="card person";

        let photo=p.headshot?.href||
          "https://a.espncdn.com/i/headshots/"+s+
          "/players/full/"+p.id+".png";

        b.innerHTML=image(photo,"photo")+
          `<div>
          <h3>${esc(p.displayName||p.fullName)}</h3>
          ${image(logo(id),"logo")}
          ${esc(name)}
          <p>#${esc(p.jersey)} ·
          ${esc(p.position?.abbreviation)} ·
          ${esc(classYear(p))}</p>
          <p>${esc(p.displayHeight)} ·
          ${esc(p.displayWeight)}</p>
          </div>`;

        b.onclick=()=>openAthlete(p.id,s,{
          displayName:p.displayName||p.fullName,
          subtitle:name,
          image:{default:photo}
        });

        list.append(b);
      });

      if(!list.children.length)
        list.textContent="No available athletes.";
    }

    search.oninput=render;
    position.onchange=render;
    classes.onchange=render;

    render();
  }

  async function showDepth(){
  return loadDepthChart(content,id,s,y);
    content.textContent="Loading depth chart...";

    let d=await opt(
      base+"/depthcharts?season="+season
    );

    content.innerHTML="<h2>Depth Chart</h2>";

    let returned=Number(d.season?.year||0);

    if((returned&&returned!==season)||
      (y!==seasonYear()&&!returned)){
      content.innerHTML+="<p>Historical depth chart cannot be verified.</p>";
      return;
    }

    let count=0;

    arr(d.depthCharts).forEach(group=>{
      let h=document.createElement("h3");
      h.textContent=group.name||"Depth Chart";
      content.append(h);

      Object.entries(group.positions||{})
        .forEach(([key,pos])=>{

          let title=document.createElement("h3");
          title.textContent=
            pos.position?.displayName||key.toUpperCase();

          content.append(title);

          arr(pos.athletes).forEach(entry=>{
            let a=entry.athlete||entry;

            if(!a.displayName&&!a.fullName)return;

            let b=document.createElement("button");
            b.className="card person";

            b.innerHTML=image(a.headshot?.href,"photo")+
              `<div>
              <h3>${esc(a.displayName||a.fullName)}</h3>
              <p>Depth rank: ${esc(entry.rank)}</p>
              </div>`;

            b.disabled=!a.id;
            b.onclick=()=>openAthlete(a.id,s,a);

            content.append(b);
            count++;
          });
        });
    });

    if(!count)
      content.innerHTML+="<p>Published depth chart unavailable from the data source.</p>";
  }

  showRoster();
          }
