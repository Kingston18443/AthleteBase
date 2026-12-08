function readPlayers(key){
  try{
    let data=JSON.parse(localStorage.getItem(key)||"[]");
    return Array.isArray(data)?data:[];
  }catch{
    return [];
  }
}

let favoritePlayers=readPlayers("athletebase-favorites");
let comparisonPlayers=readPlayers("athletebase-compare");

function savePlayers(key,players){
  try{
    localStorage.setItem(key,JSON.stringify(players));
  }catch{}
}

function samePlayer(a,b){
  return String(a.id)===String(b.id)&&a.sport===b.sport;
}

function athleteActions(parent,p){
  let controls=document.createElement("div");
  controls.className="actions";

  let favorite=document.createElement("button");
  let compare=document.createElement("button");
  let share=document.createElement("button");
  let message=document.createElement("p");

  function update(){
    favorite.textContent=favoritePlayers.some(x=>samePlayer(x,p))
      ?"★ Remove Favorite":"☆ Add Favorite";

    compare.textContent=comparisonPlayers.some(x=>samePlayer(x,p))
      ?"Remove from Compare":"Add to Compare";

    message.textContent="Comparison: "+
      comparisonPlayers.map(x=>x.name).join(" vs ");
  }

  favorite.onclick=()=>{
    if(favoritePlayers.some(x=>samePlayer(x,p))){
      favoritePlayers=favoritePlayers.filter(x=>!samePlayer(x,p));
    }else{
      favoritePlayers.push(p);
    }

    savePlayers("athletebase-favorites",favoritePlayers);
    update();
  };

  compare.onclick=()=>{
    if(comparisonPlayers.some(x=>samePlayer(x,p))){
      comparisonPlayers=comparisonPlayers.filter(x=>!samePlayer(x,p));
    }else{
      comparisonPlayers.push(p);
      comparisonPlayers=comparisonPlayers.slice(-2);
    }

    savePlayers("athletebase-compare",comparisonPlayers);
    update();
  };

  share.textContent="Copy Profile Link";

  share.onclick=async()=>{
    try{
      await navigator.clipboard.writeText(location.href);
      share.textContent="Copied!";
    }catch{
      message.textContent="Copy the URL from your browser.";
    }
  };

  controls.append(favorite,compare,share);
  parent.append(controls,message);
  update();
}

function savedPlayerCard(p){
  let b=document.createElement("button");
  b.className="card person";

  b.innerHTML=image(p.photo,"photo")+
    `<div><h3>${esc(p.name)}</h3>
    <p>${esc(clean(p.team))}</p></div>`;

  b.onclick=()=>openAthlete(p.id,p.sport,{
    displayName:p.name,
    subtitle:p.team,
    image:{default:p.photo}
  });

  return b;
}

function loadFavorites(){
  let out=$("out");

  out.innerHTML="<h1>Favorite Athletes</h1>";

  favoritePlayers.forEach(p=>{
    out.append(savedPlayerCard(p));
  });

  if(!favoritePlayers.length){
    out.innerHTML+="<p>No favorites saved yet.</p>";
  }
}

function comparisonStats(overview){
  let q=overview.statistics||{};

  return arr(q.splits).flatMap(r=>
    arr(r.stats).map((v,i)=>({
      key:(r.displayName||"Statistics")+
        " · "+(q.labels?.[i]||""),
      value:typeof v==="object"&&v
        ?v.displayValue??v.value:v
    }))
  );
}

async function loadCompare(){
  let out=$("out");
  let players=[...comparisonPlayers];

  out.innerHTML="<h1>Player Comparison</h1>";

  players.forEach(p=>{
    out.append(savedPlayerCard(p));
  });

  let clear=document.createElement("button");
  clear.textContent="Clear Comparison";

  clear.onclick=()=>{
    comparisonPlayers=[];
    savePlayers("athletebase-compare",[]);
    loadCompare();
  };

  out.append(clear);

  if(players.length<2){
    out.insertAdjacentHTML("beforeend",
      "<p>Open two athlete profiles and press Add to Compare.</p>");
    return;
  }

  let content=document.createElement("div");
  content.textContent="Loading statistics...";
  out.append(content);

  let data=await Promise.all(players.map(p=>
    athleteData(p.id,p.sport)
  ));

  if(!content.isConnected)return;

  let fields=[
    ["College",a=>clean(a.team?.displayName)],
    ["Position",a=>a.position?.displayName],
    ["Height",a=>a.displayHeight],
    ["Weight",a=>a.displayWeight],
    ["Class",a=>classYear(a)],
    ["Jersey",a=>a.jersey],
    ["High School",a=>highSchool(a)]
  ];

  let rows=fields.map(([name,fn])=>[
    esc(name),
    ...data.map(d=>esc(fn(d.a)))
  ]);

  content.innerHTML=table(
    ["Attribute",...players.map(p=>p.name)],
    rows
  );

  if(players[0].sport!==players[1].sport){
    content.innerHTML+="<p>Statistics require athletes from the same sport.</p>";
    return;
  }

  let first=comparisonStats(data[0].overview);
  let second=comparisonStats(data[1].overview);

  let stats=[];

  first.forEach(a=>{
    let b=second.find(x=>x.key===a.key);

    if(b){
      stats.push([
        esc(a.key),
        esc(a.value),
        esc(b.value)
      ]);
    }
  });

  content.innerHTML+="<h2>Statistical Comparison</h2>";

  content.innerHTML+=stats.length
    ?table(["Statistic",...players.map(p=>p.name)],stats)
    :"<p>Comparable statistics unavailable.</p>";
}
