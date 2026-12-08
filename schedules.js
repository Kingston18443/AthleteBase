function gameTime(date){
  if(!date)return "TBD";
  let d=new Date(date);
  if(isNaN(d.getTime()))return "TBD";

  return d.toLocaleTimeString("en-US",{
    hour:"numeric",
    minute:"2-digit",
    timeZone:"America/Los_Angeles"
  })+" PT";
}

function gameDate(date){
  if(!date)return "TBD";
  return new Date(date).toLocaleDateString("en-US",{
    timeZone:"America/Los_Angeles"
  });
}

function gameRow(e,s,y){
  let c=e.competitions?.[0]||{};
  let teams=arr(c.competitors);

  let away=teams.find(t=>t.homeAway==="away")||teams[0]||{};
  let home=teams.find(t=>t.homeAway==="home")||teams[1]||{};

  let status=c.status?.type||e.status?.type||{};

  let networks=arr(c.broadcasts)
    .flatMap(b=>arr(b.names));

  let score=teams.map(t=>
    t.score?.displayValue??t.score??""
  );

  let result=score.length===2&&score.every(v=>v!=="")
    ? score.join(" – ")
    : "—";

  return [
    esc(gameDate(e.date)),
    esc(gameTime(e.date)),
    teamLink(away.team?.id,away.team?.displayName,s,y),
    teamLink(home.team?.id,home.team?.displayName,s,y),
    esc(result),
    esc(status.shortDetail||status.description||"TBD"),
    esc(networks.join(", ")||"TBD")
  ];
}

async function teamSchedule(content,id,s,y){
  content.textContent="Loading team schedule...";

  let season=apiSeason(y,s);

  let d=await opt(
    SITE+path(s)+"/teams/"+id+
    "/schedule?season="+season
  );

  let returned=Number(d.season?.year||0);

  if((returned&&returned!==season)||
    (y!==seasonYear()&&!returned)){
    content.textContent=
      "Historical schedule season cannot be verified.";
    return;
  }

  let games=arr(d.events).sort(
    (a,b)=>new Date(a.date)-new Date(b.date)
  );

  content.innerHTML=
    "<h2>"+esc(seasonLabel(y,s))+" Schedule</h2>";

  if(!games.length){
    content.innerHTML+="<p>Schedule unavailable.</p>";
    return;
  }

  content.innerHTML+=table(
    ["Date","Time","Away","Home","Score","Status","TV"],
    games.map(e=>gameRow(e,s,y))
  );
}

function loadSchedules(){
  let s=$("sport").value;
  let out=$("out");

  out.innerHTML="<h1>College Sports Schedules</h1>"+
    "<p>All start times are Pacific Time.</p>";

  let date=document.createElement("input");
  date.type="date";

  date.value=new Intl.DateTimeFormat("en-CA",{
    timeZone:"America/Los_Angeles",
    year:"numeric",
    month:"2-digit",
    day:"2-digit"
  }).format(new Date());

  let controls=document.createElement("div");
  controls.className="actions";

  let content=document.createElement("div");

  out.append(date,controls,content);

  function moveDay(amount){
    let d=new Date(date.value+"T12:00:00Z");
    d.setUTCDate(d.getUTCDate()+amount);
    date.value=d.toISOString().slice(0,10);
    render();
  }

  function addButton(name,fn){
    let b=document.createElement("button");
    b.textContent=name;
    b.onclick=fn;
    controls.append(b);
  }

  addButton("Previous Day",()=>moveDay(-1));
  addButton("Next Day",()=>moveDay(1));
  addButton("Refresh",render);

  async function render(){
    let selected=date.value;

    if(!selected)return;

    content.textContent="Loading games...";

    let group=s==="college-football"?80:50;

    let url=SITE+path(s)+"/scoreboard?dates="+
      selected.replace(/-/g,"")+
      "&groups="+group+"&limit=1000";

    try{
      let d=await get(url);

      if(date.value!==selected)return;

      let games=arr(d.events).sort(
        (a,b)=>new Date(a.date)-new Date(b.date)
      );

      let y=Number(selected.slice(0,4));

      if(Number(selected.slice(5,7))<7)y--;

      content.innerHTML="<h2>"+games.length+
        " Games</h2>";

      if(!games.length){
        content.innerHTML+="<p>No games returned for this date.</p>";
        return;
      }

      content.innerHTML+=table(
        ["Date","Time","Away","Home","Score","Status","TV"],
        games.map(e=>gameRow(e,s,y))
      );

    }catch(e){
      content.textContent=
        "Schedule connection failed: "+e.message;
    }
  }

  date.onchange=render;
  render();
          }
