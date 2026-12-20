// components/FoodList.tsx
import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getFoodBasedOnCatergoryApi } from "../../services/FoodService";
import { IFoodAlternative, IFoodCatergory } from "../../interface/IFoodAlternative";
import { Search, X, Pencil, Trash2, Apple, Beef, Droplet, Salad, Wheat } from "lucide-react";
import { setBaseUrl } from "../../services/HttpService";
import { BASE_URL } from "../../common/Constant";

interface FoodListProps {
    setActiveTab: (tab: FoodListProps["activeTab"]) => void;
    activeTab: "protein" | "carbs" | "fat" | "fruit"
    onEditFood: (food: IFoodAlternative) => void;
    onDeleteFood: (food: IFoodAlternative) => void;
}


const FoodList = (props: FoodListProps) => {
    const { activeTab, setActiveTab } = props;
    const [searchTerm, setSearchTerm] = useState<string>("");


    useEffect(() => {
        setBaseUrl(BASE_URL);
    }, []);


    useEffect(() => {
        setSearchTerm("");
    }, [activeTab]);


    const { data: foodCategories, isLoading, error } = useQuery<IFoodCatergory>({
        queryKey: ["foodcatergory_list"],
        queryFn: () =>
            getFoodBasedOnCatergoryApi(null).then((res: unknown) => {
                const response = res as ApiResponse<IFoodCatergory>;
                return response.data.data;
            })
    });

    if (isLoading) return <div className="p-4 text-center">Loading food data...</div>;
    if (error) return <div className="p-4 text-center text-red-500">Error loading food data</div>;

    const groups = [
        { key: "protein", label: "Protein", items: foodCategories?.Protein ?? [], icon: Beef },
        { key: "carbs", label: "Carbs", items: foodCategories?.Carbs ?? [], icon: Wheat },
        { key: "fat", label: "Fats", items: foodCategories?.Fat ?? [], icon: Droplet },
        { key: "fruit", label: "Fruit", items: foodCategories?.Fruit ?? [], icon: Apple },
    ] as const;
    const current = groups.find(group => group.key === activeTab) ?? groups[0];
    const query = searchTerm.trim().toLowerCase();
    const foods = current.items.filter(food => food.name.toLowerCase().includes(query));

    return (
        <section>
            <div className="grid grid-cols-4 gap-1.5 sm:gap-3">
                {groups.map(({ key, label, icon: Icon, items }) => (
                    <button key={key} aria-pressed={key === activeTab}
                        onClick={() => { setActiveTab(key); }}
                        className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 py-3 rounded-xl border font-semibold text-sm transition-colors ${key === activeTab
                            ? "bg-rose-600 border-rose-600 text-white shadow-sm"
                            : "bg-card hover:border-rose-400"}`}>
                        <Icon size={18} />
                        {label}
                        <span className="rounded-full bg-black/10 px-2 text-xs leading-5 tabular-nums">{items.length}</span>
                    </button>
                ))}
            </div>
            <div className="my-4 flex flex-wrap items-center justify-between gap-3">
                <div className="relative w-full sm:max-w-sm">
                    <Search className="absolute left-3 top-3 text-muted-foreground" size={18} />
                    <input aria-label="Search foods" placeholder={`Search ${current.label.toLowerCase()} by name`}
                        className="w-full rounded-xl border bg-card px-10 h-11 focus:ring-2 focus:ring-rose-500 outline-none sm:text-sm"
                        value={searchTerm} onChange={event => setSearchTerm(event.target.value)} />
                    {searchTerm && <button aria-label="Clear search" onClick={() => setSearchTerm("")}
                        className="absolute right-0 top-0 p-3"><X size={18} /></button>}
                </div>
                <span role="status" className="text-sm text-muted-foreground">
                    {foods.length} {foods.length === 1 ? "food" : "foods"} · Nutrition per 100 g
                </span>
            </div>
            {!foods.length && <p className="rounded-xl border bg-card py-12 text-center">
                {query ? "No matches. Try another name or category." : "No foods in this category yet."}
            </p>}
            <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(min(100%,320px),1fr))]">
                {foods.map(food => (
                    <FoodCard key={food.id ?? food.name} food={food} onEdit={props.onEditFood} onDelete={props.onDeleteFood} />
                ))}
            </div>
        </section>
    );
};

const nutrients = [
    ["calories", "Calories"], ["protein", "Protein"], ["carbs", "Carbs"],
    ["fat", "Fat"], ["fiber", "Fiber"], ["sugar", "Sugar"],
] as const;

const FoodCard = ({ food, onEdit, onDelete }: {
    food: IFoodAlternative;
    onEdit: FoodListProps["onEditFood"];
    onDelete: FoodListProps["onDeleteFood"];
}) => (
    <article className="min-w-0 rounded-2xl border bg-card p-4 shadow-sm">
        <div className="flex items-center gap-3">
            <div className="relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-rose-50 text-rose-600">
                <Salad aria-hidden />
                {food.imageUrl && <img key={food.imageUrl} loading="lazy" alt=""
                    src={`${BASE_URL}/uploads/nutriimg/${food.imageUrl}`}
                    onError={event => { event.currentTarget.hidden = true; }}
                    className="absolute inset-0 w-full h-full object-cover bg-card" />}
            </div>
            <div className="min-w-0 flex-1">
                <h3 className="font-semibold leading-tight break-words">{food.name}</h3>
                <p className="text-sm text-muted-foreground">{food.quantity}</p>
            </div>
            <div className="flex shrink-0 text-muted-foreground">
                <button aria-label={`Edit ${food.name}`} onClick={() => onEdit(food)}
                    className="rounded-lg p-2.5 hover:bg-muted hover:text-foreground"><Pencil size={17} /></button>
                <button aria-label={`Delete ${food.name}`} onClick={() => onDelete(food)}
                    className="rounded-lg p-2.5 hover:bg-rose-50 hover:text-rose-700"><Trash2 size={17} /></button>
            </div>
        </div>
        <dl className="my-4 grid grid-cols-3 gap-y-3 rounded-xl bg-muted/60 py-3 text-center">
            {nutrients.map(([key, label]) => (
                <div key={key}>
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="font-semibold tabular-nums">{food[key] ?? "—"}
                        {food[key] != null && <span className="ml-0.5 text-xs font-normal">{key === "calories" ? "kcal" : "g"}</span>}
                    </dd>
                </div>
            ))}
        </dl>
        <div className="flex items-center gap-3 text-sm">
            Health score
            <div className="flex-1 rounded-full bg-muted">
                <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${Math.min(100, Math.max(0, food.health_score ?? 0))}%` }} />
            </div>
            <strong>{food.health_score == null ? "—" : `${food.health_score}/100`}</strong>
        </div>
        {(!!food.benefits?.length || food.note) && (
            <details className="mt-3 border-t pt-3 text-sm break-words">
                <summary className="cursor-pointer font-medium">{[food.benefits?.length && "Benefits", food.note && "Notes"].filter(Boolean).join(" & ")}</summary>
                <ul className="list-disc pl-5">{food.benefits?.map((benefit, i) => <li key={i}>{benefit}</li>)}</ul>
                {food.note && <p className="mt-2 whitespace-pre-wrap">{food.note}</p>}
            </details>
        )}
    </article>
);

export default FoodList;
