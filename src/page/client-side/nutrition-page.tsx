import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Apple, ArrowDownUp, Beef, ChevronDown, ChevronRight, Droplet, Info, Salad, Search, Wheat } from "lucide-react";
import { MobileNav } from "../../components/layout/mobile-nav";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../../components/ui/dialog";
import { BASE_URL } from "../../common/Constant";
import { setBaseUrl } from "../../services/HttpService";
import { getFoodBasedOnCatergoryApi, getSwappedNutriProducts } from "../../services/FoodService";
import type { IFoodAlternative as Food, IFoodCatergory as Catalog } from "../../interface/IFoodAlternative";
import { distinctAlternatives } from "../../lib/nutriSwap";
import "./nutrition.css";

type Category = keyof Catalog;
type Portion = Food & { grams: number };
type Match = Portion & { score: number };
type Result = { original: Portion; data: Match[]; focus: "protein" | "carbs" | "fat" };
const categories = [["Protein",Beef],["Carbs",Wheat],["Fat",Droplet],["Fruit",Apple]] as const;
const goals = [["maintenance","Maintain"],["fat-loss","Fat loss"],["muscle-gain","Muscle gain"]] as const;
const nutrients = [["calories","Calories"," kcal"],["protein","Protein"," g"],["carbs","Carbs"," g"],["fat","Fat"," g"],["fiber","Fibre"," g"],["sugar","Sugar"," g"]] as const;
const fmt = (n: number) => Number(n).toLocaleString("en-US",{maximumFractionDigits:1});
const delta = (n: number) => (n > 0 ? "+" : "") + fmt(n);
const level = (n: number) => n >= 95 ? "Excellent match" : n >= 85 ? "Good match" : n >= 75 ? "Similar" : "Trade-offs";
const valid = (g: number) => Number.isFinite(g) && g >= 1 && g <= 1000;

function FoodImage({food}: {food: Food}) {
  const [failed, setFailed] = useState(false);
  return <span className="ns-image">{food.imageUrl && !failed ?
    <img alt="" loading="lazy" src={BASE_URL + "/uploads/nutriimg/" + food.imageUrl} onError={() => setFailed(true)} /> : <Salad size={21}/>}</span>;
}

export default function NutritionPage() {
  const [category,setCategory] = useState<Category>("Protein");
  const [food,setFood] = useState<Food>();
  const [quantity,setQuantity] = useState("100");
  const [goal,setGoal] = useState<typeof goals[number][0]>("maintenance");
  const [search,setSearch] = useState("");
  const [highlight,setHighlight] = useState(-1);
  const field = React.useRef<HTMLInputElement>(null);
  const [picker,setPicker] = useState(false);
  const [request,setRequest] = useState<Record<string,unknown>>();
  const [compare,setCompare] = useState<Match>();
  const [limit,setLimit] = useState(4);
  const grams = Number(quantity);
  const clear = () => { setRequest(undefined); setCompare(undefined); setLimit(4); };
  const catalog = useQuery({
    queryKey:["foodcatergory_list"],
    queryFn: async () => {
      setBaseUrl(BASE_URL);
      const res = await getFoodBasedOnCatergoryApi(null) as {data:{success:boolean; data:Catalog}};
      if (!res.data.success || !categories.every(([key]) => Array.isArray(res.data.data?.[key]))) throw new Error();
      return res.data.data;
    },
  });
  const result = useQuery({
    queryKey:["nutriswap",request],
    enabled:!!request, retry:false, staleTime:30000,
    queryFn: async () => {
      setBaseUrl(BASE_URL);
      const res = await getSwappedNutriProducts(request) as {data:Result & {success:boolean}};
      if (!res.data.success || !res.data.original || !Array.isArray(res.data.data)) throw new Error();
      return { ...res.data, data: distinctAlternatives(res.data.original.name, res.data.data) };
    },
  });
  const data = request ? result.data : undefined;
  const original = data?.original;
  const foods = catalog.data?.[category] ?? [];
  const matches = food ? foods : foods.filter(item => item.name.toLowerCase().includes(search.trim().toLowerCase()));
  const choose = (item:Food) => {
    setFood(item);
    setSearch(item.name);
    setPicker(false);
    field.current?.blur();
    clear();
  };
  useEffect(() => {
    if (picker && highlight >= 0) document.getElementById("food-option-"+highlight)?.scrollIntoView({block:"nearest"});
  }, [picker,highlight]);
  useEffect(() => {
    if (data) document.getElementById("ns-results")?.scrollIntoView({block:"start"});
  },[data]);
  return <div className="ns flex flex-col h-full overflow-hidden">
    <main className="flex-1 overflow-y-auto pb-28">
      <header className="ns-hero"><div className="ns-wrap">
        <div className="ns-top"><span><ArrowDownUp size={15}/> FOOD COMPARISON</span><small>{import.meta.env.MODE === "local-preview" ? "Includes demo foods" : "Per serving"}</small></div>
        <h1>NutriSwap</h1>
        <p>Find a portion that fits your meal.</p>
        <div className="ns-tabs">{categories.map(([key,Icon]) =>
          <button key={key} aria-pressed={category===key} onClick={()=>{
            if (category!==key) {setCategory(key);setSearch("");setPicker(false);setFood(undefined);clear();}
          }}><Icon size={17}/>{key}</button>)}</div>
      </div></header>
      <div className="ns-wrap ns-content">
        <form className="ns-panel" onSubmit={event=>{
          event.preventDefault();
          if (!food || !valid(grams)) return;
          setLimit(4);
          setRequest({Food:food.name,FoodId:food.id,FoodType:category,Quantity:grams,NutritionGoal:goal});
        }}>
          <h2>What are you replacing?</h2>
          {catalog.isError ? <button type="button" className="ns-field" onClick={()=>catalog.refetch()}>Food catalog unavailable · Retry</button> :
          <div className="ns-autocomplete">
            <label className="ns-field">
              <Search size={18}/>
              <input ref={field} role="combobox" aria-label="Search foods" autoComplete="off"
                aria-expanded={picker} aria-autocomplete="list" aria-controls={picker ? "food-options" : undefined}
                aria-activedescendant={picker && matches[highlight] ? "food-option-"+highlight : undefined}
                disabled={catalog.isLoading} value={search}
                placeholder={catalog.isLoading ? "Loading foods…" : "Search " + category.toLowerCase() + " foods"}
                onFocus={e=>{setPicker(true);setHighlight(-1);if(food)e.target.select();}}
                onClick={()=>setPicker(true)} onBlur={()=>setPicker(false)}
                onChange={e=>{setSearch(e.target.value);setFood(undefined);setPicker(true);setHighlight(-1);clear();}}
                onKeyDown={e=>{
                  if (e.nativeEvent.isComposing) return;
                  if (e.key==="Escape") {setPicker(false);return;}
                  if (e.key==="ArrowDown" || e.key==="ArrowUp") {
                    e.preventDefault();
                    setPicker(true);
                    if (matches.length) setHighlight(e.key==="ArrowDown" ? (highlight+1)%matches.length :
                      highlight<=0 ? matches.length-1 : highlight-1);
                  }
                  if (picker && e.key==="Enter" && (!food || highlight>=0)) {
                    e.preventDefault();
                    const item = matches[Math.max(0,highlight)];
                    if (item) choose(item);
                  }
                }}/>
              <ChevronDown size={16}/>
            </label>
            {picker && <div className="ns-list" role="listbox" aria-label={category+" foods per 100 g"} id="food-options">
              {!matches.length && <p role="status">No foods found. Try another name or category.</p>}
              {matches.map((item,index)=><button type="button" role="option" tabIndex={-1}
                id={"food-option-"+index} aria-selected={highlight===index} key={item.id ?? item.name}
                onMouseDown={e=>e.preventDefault()} onClick={()=>choose(item)}>
                <FoodImage food={item}/><span>{item.name}<small>{fmt(item.calories)} kcal · {fmt(item[category==="Protein"?"protein":category==="Fat"?"fat":"carbs"])} g {category==="Fruit"?"carbs":category.toLowerCase()}</small></span><ChevronRight size={16}/>
              </button>)}
            </div>}
          </div>}
          <div className="ns-portion">
            <label>Portion <input aria-label="Portion in grams" type="number" step="any" min="1" max="1000" inputMode="decimal" required value={quantity}
              onChange={e=>{setQuantity(e.target.value);clear();}}/> g</label>
            {[50,100,150,200].map(n=><button type="button" key={n} aria-pressed={grams===n} onClick={()=>{setQuantity(String(n));clear();}}>{n}g</button>)}
          </div>
          {!valid(grams) && <p role="alert">Enter 1 to 1,000 grams.</p>}
          {food && valid(grams) && <div className="ns-overview">
            {nutrients.slice(0,4).map(([key,name])=><div key={key}><small>{name}</small>
              <strong>{fmt(original?.[key] ?? Number((Number(food[key])*grams/100).toFixed(key==="calories"?0:1)))}{key!=="calories" && "g"}</strong></div>)}
          </div>}
          <h3>Fitness goal</h3>
          <div className="ns-goals">{goals.map(([key,name])=><button type="button" aria-pressed={goal===key} key={key} onClick={()=>{setGoal(key);clear();}}>{name}</button>)}</div>
          <button type="submit" className="ns-primary" disabled={!food || !valid(grams) || result.isFetching}>
            <ArrowDownUp size={17}/>{result.isFetching ? "Comparing…" : "Find alternatives"}</button>
        </form>
        {request && result.isError && <button className="ns-panel w-full" onClick={()=>result.refetch()}>Couldn’t calculate alternatives. Tap to retry.</button>}
        {data && <section id="ns-results" aria-live="polite">
          <h2>{data.data.length ? "Ranked alternatives" : "No close matches"}</h2>
          <p>{data.data.length ? "For " + data.original.grams + " g " + data.original.name + " · Matching " + data.focus :
            "Try a different portion or food. No distinct alternative met the portion and nutrition limits."}</p>
          {data.data.slice(0,limit).map((alt,index)=>
            <button type="button" key={alt.id ?? alt.name} className="ns-panel ns-option" onClick={()=>setCompare(alt)}>
              <div className="ns-top"><span>{index===0 && alt.score>=75 ? "Best match" : level(alt.score)}</span><b>{alt.score}/100</b></div>
              <div className="ns-title"><FoodImage food={alt}/><strong>{alt.name}</strong><b>{alt.grams} g</b><ChevronRight size={17}/></div>
              <div className="ns-overview">{nutrients.slice(0,4).map(([key,name])=><div key={key}><small>{name}</small><strong>{fmt(alt[key])}{key!=="calories" && "g"}</strong></div>)}</div>
              <p>{delta(alt.calories-data.original.calories)} kcal · {delta(alt[data.focus]-data.original[data.focus])} g {data.focus} <span>Compare</span></p>
            </button>)}
          {limit<data.data.length && <button className="ns-more" onClick={()=>setLimit(n=>n+4)}>Show more ({data.data.length-limit})</button>}
        </section>}
        <details className="ns-help"><summary><Info size={16}/> How matches work</summary>
          <p>Portions aim for the selected nutrient within 20% and at most 20% more calories. Fruit matches carbohydrates against other fruits. Portion limits vary by food type.</p>
          <p>The score weighs the selected nutrient, calories, other macros, serving size and category. Maintain favors similar calories, fat loss favors slightly fewer, and muscle gain favors protein and avoids large calorie drops.</p>
          <p>Only the highest-ranked preparation of each recognized ingredient is shown. Scores are estimates. Check ingredients and preparation separately. Comparing food leaves your meal plan unchanged.</p>
        </details>
      </div>
    </main>
    <MobileNav/>

    <Dialog open={!!compare} onOpenChange={open=>{if(!open)setCompare(undefined);}}>
      {original && compare && <DialogContent className="ns ns-dialog">
        <DialogTitle>Serving comparison</DialogTitle>
        <DialogDescription>{level(compare.score)} · {compare.score}/100 based on your selected goal</DialogDescription>
        <table><thead><tr><th>Per serving</th><th>{original.name}<br/>{original.grams} g</th><th>{compare.name}<br/>{compare.grams} g</th></tr></thead>
          <tbody>{nutrients.map(([key,name,u])=><tr key={key}><th>{name}</th><td>{fmt(original[key])}{u}</td><td>{fmt(compare[key])}{u}<small>{delta(compare[key]-original[key])}{u}</small></td></tr>)}</tbody>
        </table>
        {compare.benefits?.filter(Boolean).map((text,i)=><p key={i}>{text}</p>)}
        {compare.note && <p>{compare.note}</p>}
        <button className="ns-primary" onClick={()=>setCompare(undefined)}>Back to alternatives</button>
      </DialogContent>}
    </Dialog>
  </div>;
}
