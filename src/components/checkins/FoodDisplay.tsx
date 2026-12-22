import React from "react";
import { ChevronDown, Apple, Banana, Bean, Beef, Carrot, Cherry, Coffee, CookingPot, Croissant, Drumstick, Droplet, Egg, Fish, GlassWater, Grape, Leaf, Milk, Nut, Salad, Sandwich, Soup, Wheat } from "lucide-react";
import type { IMealFoodItem } from "../../interface/IMealPlan";
import "./food-display.css";

const foods = [
  [/egg(s)?|omelet|omelette/,Egg,"gold"],
  [/chicken|turkey|poultry|drumstick/,Drumstick,"amber"],
  [/fish|salmon|tuna|prawn|shrimp|sardine|tilapia|mackerel/,Fish,"blue"],
  [/beef|lamb|steak|pork|mutton|meat/,Beef,"rose"],
  [/peanut butter|almond|cashew|walnut|peanut|nuts?|pistachio|seeds?/,Nut,"amber"],
  [/milk|paneer|cheese|curd|yogh?urt|whey|dairy|shake/,Milk,"blue"],
  [/oil|ghee|butter|fat/,Droplet,"gold"],
  [/coffee|tea|cocoa/,Coffee,"amber"],
  [/water|juice|drink/,GlassWater,"blue"],
  [/banana|plantain/,Banana,"gold"],
  [/grapes?/,Grape,"purple"],
  [/berr(y|ies)|cherry|cherries/,Cherry,"rose"],
  [/apple|orange|mango|fruit|papaya|guava|melon|kiwi/,Apple,"rose"],
  [/beans?|lentil|dal|dhal|chana|chickpea|rajma|soy|tofu|pulses?/,Bean,"green"],
  [/bread|toast|bun|croissant/,Croissant,"amber"],
  [/sandwich|wrap|burger/,Sandwich,"gold"],
  [/rice|porridge|oatmeal|soup|poha|upma|biryani/,Soup,"amber"],
  [/oats?|wheat|roti|chapati|dosa|idli|quinoa|pasta|millet|grain|carbs?/,Wheat,"gold"],
  [/carrot|potato|beetroot/,Carrot,"amber"],
  [/spinach|lettuce|greens?|kale/,Leaf,"green"],
  [/salad|veg|vegetable|broccoli|cucumber|tomato/,Salad,"green"],
  [/protein/,Beef,"rose"],
] as const;

export function FoodIcon({name,category}:{name:string;category?:string}) {
  const match=(value:string)=>foods.find(([pattern])=>pattern.test(value.toLowerCase()));
  const result=match(name)||match(category??"");
  const Icon=result?.[1]??CookingPot;
  return <span aria-hidden="true" className="food-glyph" data-tone={result?.[2]??"green"}><Icon size={20} strokeWidth={1.8}/></span>;
}

const MacroVisibility = React.createContext<{expanded:boolean; toggle:()=>void} | null>(null);

export function FoodMacroProvider({children}:{children:React.ReactNode}) {
  const [expanded,setExpanded] = React.useState(false);
  return <MacroVisibility.Provider value={{expanded,toggle:()=>setExpanded(value=>!value)}}>
    {children}
  </MacroVisibility.Provider>;
}

export function FoodNutrition({food}:{food:IMealFoodItem}) {
  const visibility = React.useContext(MacroVisibility);
  const values = [
    ["Calories",food.CaloriesPer100g,"kcal"],
    ["Protein",food.ProteinPer100g,"g"],
    ["Carbs",food.CarbsPer100g,"g"],
    ["Fat",food.FatPer100g,"g"],
  ] as const;
  if(!values.some(([,n])=>n!=null)) return <span className="meal-missing">Nutrition unavailable</span>;
  return <div className="food-macros">
    {visibility && <button type="button" className="macro-toggle" aria-expanded={visibility.expanded}
      aria-label={(visibility.expanded?"Hide":"Show")+" macros for all foods"} onClick={visibility.toggle}>
      {visibility.expanded?"Hide macros":"Show macros"} <ChevronDown size={15} aria-hidden="true"/>
    </button>}
    {(!visibility || visibility.expanded) && <dl className="meal-values">{values.map(([label,n,unit])=>
    <div key={label}><dt>{label}</dt><dd>{n==null?"—":<>{Math.round(n*food.PlannedQty/100)}<small>{unit}</small></>}</dd></div>)}</dl>}
  </div>;
}
