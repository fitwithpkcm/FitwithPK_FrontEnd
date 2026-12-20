import React, { useEffect, useRef, useState } from "react";
import { Plus, Check, X, FileText, Save, Edit, Trash, ArrowLeft, ImageIcon, Minus, CircleX, XIcon, Search } from "lucide-react";
import { MobileAdminNav } from "../../components/layout/mobile-admin-nav";
import { AdminPageHeader } from "../../components/layout/page-header";
import { Button } from "../../components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../../components/ui/dialog";
import { BASE_URL } from "../../common/Constant";
import { setBaseUrl } from "../../services/HttpService";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { nutriInsert, nutriUpdate, nutriDelete } from "../../services/AdminServices";
import { IFoodAlternative } from "../../interface/IFoodAlternative";
import FoodList from "./foodlist-component";
import { searchOpenFoodFacts, extractOffMacrosPer100g, IOffProduct } from "../../services/OpenFoodFactsService";
// Interface for food items
interface FoodItem {
    id: number;
    name: string;
    macros: {
        calories: number;
        protein: number;
        carbs: number;
        fat: number;
        fiber: number;
        sugar: number;
    };
    quantity: number;
    unit: string;
    benefits: string[];
    notes?: string;
}

interface IFoodCatergory {
    Protein: IFoodAlternative[];
    Carbs: IFoodAlternative[];
    Fat: IFoodAlternative[];
}

export default function NutriSwapScreen() {

    const queryClient = useQueryClient();
    // State for the next ID to assign
    const [nextId, setNextId] = useState<number>(1);

    // State for the food form
    const [foodName, setFoodName] = useState<string>("");
    const [calories, setCalories] = useState<string>("");
    const [protein, setProtein] = useState<string>("");
    const [carbs, setCarbs] = useState<string>("");
    const [fat, setFat] = useState<string>("");
    const [fiber, setFiber] = useState<string>("");
    const [sugar, setSugar] = useState<string>("");
    const [benefitsInput, setBenefitsInput] = useState<string>("");
    const [benefits, setBenefits] = useState<string[]>([]);
    const [notes, setNotes] = useState<string>("");
    const [showNotes, setShowNotes] = useState<boolean>(false);
    const [category, setFoodCatergory] = useState<"protein" | "carbs" | "fat" | "fruit">("protein");
    const [healthscore, setHealthScore] = useState<string>("");


    const [uploadedImages, setUploadedImages] = useState<string[]>([]);
    const [files, setFiles] = useState<File[]>([]);
    const [isUploading, setIsUploading] = useState(false);
    const [existingImageUrl, setExistingImageUrl] = useState<string>("");

    const fileInputRef = useRef<HTMLInputElement>(null);

    // State for the food list
    const [foodItems, setFoodItems] = useState<FoodItem[]>([]);

    // State for search functionality
    const [searchTerm, setSearchTerm] = useState<string>("");

    // State for editing mode
    const [editMode, setEditMode] = useState<boolean>(false);
    const [editingItemId, setEditingItemId] = useState<number | null>(null);

    const [addNewFoodUI, setAddNewFoodUI] = useState<boolean>(false);

    // Open Food Facts autofill (branded/packaged products)
    const [offQuery, setOffQuery] = useState<string>("");
    const [offResults, setOffResults] = useState<IOffProduct[]>([]);
    const [offSearching, setOffSearching] = useState<boolean>(false);
    const [offOpen, setOffOpen] = useState<boolean>(false);

    //constructor basil
    useEffect(() => {
        setBaseUrl(BASE_URL);
    }, []);


    // Define the mutations
    const { mutate: insertFoodItem } = useMutation({
        mutationFn: nutriInsert,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["foodcatergory_list"] });
            resetForm();
            setAddNewFoodUI(false);
            alert("Food item saved successfully!");
        },
        onError: (error) => {
            console.error("Error saving food item:", error);
            alert("Failed to save food item");
        }
    });

    const { mutate: updateFoodItemMutate } = useMutation({
        mutationFn: nutriUpdate,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["foodcatergory_list"] });
            handleCancelEdit();
            setAddNewFoodUI(false);
            alert("Food item updated successfully!");
        },
        onError: (error) => {
            console.error("Error updating food item:", error);
            alert("Failed to update food item");
        }
    });

    const { mutate: deleteFoodItemMutate } = useMutation({
        mutationFn: nutriDelete,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["foodcatergory_list"] });
            alert("Food item deleted successfully!");
        },
        onError: (error) => {
            console.error("Error deleting food item:", error);
            alert("Failed to delete food item");
        }
    });

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFiles = event.target.files;
        if (!selectedFiles || selectedFiles.length === 0) return;

        const newFiles = Array.from(selectedFiles);
        setFiles(newFiles);

        // Create preview URLs for the selected files (just for UI preview)
        const newImageUrls = newFiles.map(file => URL.createObjectURL(file));
        setUploadedImages(newImageUrls);
    };

    const handleAddFoodItem = async () => {
        if (!foodName) {
            alert("Please enter a name for the food item");
            return;
        }

        if (!(Number(calories) > 0) || [protein, carbs, fat, fiber, sugar].some(n => !Number.isFinite(Number(n)) || Number(n) < 0 || Number(n) > 100)) {
            alert("Enter positive calories and nutrient values between 0 and 100 g per 100 g.");
            return;
        }

        // Create FormData object
        const formData = new FormData();

        if (editMode && editingItemId != null) {
            formData.append("id", String(editingItemId));
        }

        // Append all food data
        formData.append("name", foodName);
        formData.append("quantity", "100");
        formData.append("unit", "g");
        formData.append("calories", calories);
        formData.append("protein", protein);
        formData.append("carbs", carbs);
        formData.append("fat", fat);
        formData.append("fiber", fiber);
        formData.append("sugar", sugar);
        formData.append("category", category);
        formData.append("benefits", JSON.stringify(benefits));
        formData.append("note", notes);
        formData.append("healthscore", healthscore);

        if (notes) formData.append("notes", notes);

        // Append files if they exist
        if (files.length > 0) {
            files.forEach((file) => {
                formData.append("Nutri_Img", file);
            });
        }

        // Execute the mutation
        if (editMode && editingItemId != null) {
            updateFoodItemMutate(formData);
        } else {
            insertFoodItem(formData);
        }
    };

    // Populate the form with an existing food item for editing
    const handleEditFood = (food: IFoodAlternative) => {
        if (food.id == null) return;
        setEditMode(true);
        setEditingItemId(food.id);
        setFoodName(food.name);
        setCalories(String(food.calories));
        setProtein(String(food.protein));
        setCarbs(String(food.carbs));
        setFat(String(food.fat));
        setFiber(String(food.fiber));
        setSugar(String(food.sugar));
        setBenefits(food.benefits ?? []);
        setBenefitsInput("");
        setNotes(food.note ?? "");
        setShowNotes(!!food.note);
        setHealthScore(food.health_score != null ? String(food.health_score) : "");
        setFoodCatergory((food.category?.toLowerCase() as "protein" | "carbs" | "fat" | "fruit") ?? "protein");
        setExistingImageUrl(food.imageUrl ?? "");
        setUploadedImages([]);
        setFiles([]);
        setAddNewFoodUI(true);
    };

    // Delete a food item after confirmation
    const handleDeleteFood = (food: IFoodAlternative) => {
        if (food.id == null) return;
        if (!window.confirm(`Delete "${food.name}"? This cannot be undone.`)) return;
        deleteFoodItemMutate({ id: food.id });
    };

    // Reset form fields
    const resetForm = () => {
        setFoodName("");
        setCalories("");
        setProtein("");
        setCarbs("");
        setFat("");
        setFiber("");
        setSugar("");
        setBenefits([]);
        setBenefitsInput("");
        setNotes("");
        setShowNotes(false);
        setHealthScore("");
        setFoodCatergory("protein");
        setUploadedImages([]);
        setFiles([]);
        setExistingImageUrl("");
    };



    // Cancel editing
    const handleCancelEdit = () => {
        setEditMode(false);
        setEditingItemId(null);
        resetForm();
    };

    // Handle adding a benefit
    const handleAddBenefit = () => {
        if (benefitsInput.trim()) {
            if (!benefits.includes(benefitsInput.trim())) {
                setBenefits([...benefits, benefitsInput.trim()]);
            }
            setBenefitsInput("");
        }
    };

    // Handle removing a benefit
    const handleRemoveBenefit = (benefit: string) => {
        setBenefits(benefits.filter(b => b !== benefit));
    };

    const handleOffSearch = async () => {
        if (!offQuery.trim()) return;
        setOffSearching(true);
        try {
            const results = await searchOpenFoodFacts(offQuery.trim());
            setOffResults(results);
            setOffOpen(true);
        } catch (error) {
            alert(error instanceof Error ? error.message : "Open Food Facts search failed");
        } finally {
            setOffSearching(false);
        }
    };

    const handleOffSelect = (product: IOffProduct) => {
        const macros = extractOffMacrosPer100g(product);
        if (!foodName.trim()) setFoodName(product.product_name || offQuery);
        setCalories(String(macros.calories));
        setProtein(String(macros.protein));
        setCarbs(String(macros.carbs));
        setFat(String(macros.fat));
        setFiber(String(macros.fiber));
        setSugar(String(macros.sugar));
        setOffOpen(false);
        setOffResults([]);
        setOffQuery("");
    };

    const handleRemoveImage = (index: number) => {
        const newImages = [...uploadedImages];
        newImages.splice(index, 1);
        setUploadedImages(newImages);

        const newFiles = [...files];
        newFiles.splice(index, 1);
        setFiles(newFiles);
    };

    return (
        <>
            {/* Header */}
            <AdminPageHeader title="NutriSwap" subtitle="Manage food alternatives" />

            <div className="p-4">
                <Button
                    onClick={() => setAddNewFoodUI(!addNewFoodUI)}
                    className="fixed bottom-20 right-5 w-14 h-14 rounded-full shadow-lg flex items-center justify-center to-primary-600 hover:from-rose-600 hover:to-primary-700 text-white transition-all dark:shadow-lg dark:shadow-rose-500/20 border-2 border-white dark:border-gray-800"
                >
                    {!addNewFoodUI ? (
                        <Plus className="h-6 w-6 text-white" />
                    ) : (
                        <XIcon className="h-6 w-6 text-white" />
                    )}
                </Button>
                <p className="mb-4 text-sm text-gray-600">Manage food items with their nutritional profiles</p>

                <div className="space-y-6">
                    {/* Food Entry Form */}
                    {addNewFoodUI && <div className="p-4 bg-blue-50 rounded-lg">
                        <h2 className="font-medium mb-3">
                            {editMode ? `Edit ${foodName}` : "Add New Food Item"}
                        </h2>

                        <div className="mb-4">
                            <label className="block text-sm font-medium mb-1">Autofill from Open Food Facts</label>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    className="flex-grow px-3 py-2 border rounded-md"
                                    placeholder="Search a packaged product (e.g., Lay's Classic)"
                                    value={offQuery}
                                    onChange={(e) => setOffQuery(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                            e.preventDefault();
                                            handleOffSearch();
                                        }
                                    }}
                                />
                                <button
                                    type="button"
                                    className="px-3 py-2 bg-primary-600 text-white rounded-md text-sm flex items-center gap-1 disabled:opacity-50 flex-shrink-0"
                                    onClick={handleOffSearch}
                                    disabled={offSearching || !offQuery.trim()}
                                >
                                    {offSearching ? "Searching…" : <><Search size={14} /> Search</>}
                                </button>
                            </div>

                            {offOpen && offResults.length > 0 && (
                                <div className="mt-2 border rounded-md max-h-56 overflow-y-auto bg-white">
                                    {offResults.map(product => {
                                        const macros = extractOffMacrosPer100g(product);
                                        return (
                                            <button
                                                type="button"
                                                key={product.code}
                                                className="w-full text-left px-3 py-2 hover:bg-gray-50 border-b last:border-b-0 flex items-center justify-between gap-2"
                                                onClick={() => handleOffSelect(product)}
                                            >
                                                <span className="min-w-0">
                                                    <span className="block text-sm text-gray-800 truncate">{product.product_name || "(unnamed product)"}</span>
                                                    <span className="block text-[11px] text-gray-400 truncate">{product.brands || "Unknown brand"}</span>
                                                </span>
                                                <span className="text-[11px] text-gray-400 flex-shrink-0">{macros.calories} kcal /100g</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                            {offOpen && offResults.length === 0 && !offSearching && (
                                <p className="text-xs text-gray-400 mt-1">No Open Food Facts matches found.</p>
                            )}
                            <p className="text-[11px] text-gray-400 mt-1">
                                Best for branded/packaged products — values come from the product's own nutrition label data, already per 100g.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                            <div>
                                <label className="block text-sm font-medium mb-1">Category</label>
                                <select
                                    value={category}
                                    onChange={(e) => setFoodCatergory(e.target.value as "protein" | "carbs" | "fat" | "fruit")}
                                    className="w-full px-3 py-2 border rounded-md"
                                >
                                    <option value="protein">Protein</option>
                                    <option value="carbs">Carbs</option>
                                    <option value="fat">Fat</option>
                                    <option value="fruit">Fruit</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-medium mb-1">Name</label>
                                <input
                                    type="text"
                                    className="w-full px-3 py-2 border rounded-md"
                                    placeholder="Enter food name"
                                    value={foodName}
                                    onChange={(e) => setFoodName(e.target.value)}
                                />
                            </div>

                            <div className="flex gap-2 items-center">
                                <div className="flex-grow">
                                    <label className="block text-sm font-medium mb-1">Nutrition values per</label>
                                    <input
                                        type="number"
                                        className="w-full px-3 py-2 border rounded-md"
                                        placeholder="100"
                                        value="100" readOnly aria-label="Nutrition basis in grams"
                                    />
                                </div>
                                <div className="w-10 pt-6 text-center">
                                    <span>g</span>
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-3">
                            <div>
                                <label className="block text-sm font-medium mb-1">Calories</label>
                                <input
                                    type="number"
                                    className="w-full px-3 py-2 border rounded-md"
                                    placeholder=""
                                    value={calories}
                                    onChange={(e) => setCalories(e.target.value)}
                                    min={0}
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium mb-1">Protein (g)</label>
                                <input
                                    type="number"
                                    className="w-full px-3 py-2 border rounded-md"
                                    placeholder=""
                                    value={protein}
                                    onChange={(e) => setProtein(e.target.value)}
                                    min={0}
                                    step="0.1"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium mb-1">Carbs (g)</label>
                                <input
                                    type="number"
                                    className="w-full px-3 py-2 border rounded-md"
                                    placeholder=""
                                    value={carbs}
                                    onChange={(e) => setCarbs(e.target.value)}
                                    min={0}
                                    step="0.1"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium mb-1">Fat (g)</label>
                                <input
                                    type="number"
                                    className="w-full px-3 py-2 border rounded-md"
                                    placeholder=""
                                    value={fat}
                                    onChange={(e) => setFat(e.target.value)}
                                    min={0}
                                    step="0.1"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium mb-1">Fiber (g)</label>
                                <input
                                    type="number"
                                    className="w-full px-3 py-2 border rounded-md"
                                    placeholder=""
                                    value={fiber}
                                    onChange={(e) => setFiber(e.target.value)}
                                    min={0}
                                    step="0.1"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium mb-1">Sugar (g)</label>
                                <input
                                    type="number"
                                    className="w-full px-3 py-2 border rounded-md"
                                    placeholder=""
                                    value={sugar}
                                    onChange={(e) => setSugar(e.target.value)}
                                    min={0}
                                    step="0.1"
                                />
                            </div>
                        </div>

                        <div className="mb-3">
                            <label className="block text-sm font-medium mb-1">Health Score</label>
                            <div className="flex items-center gap-2 mb-2">
                                <input
                                    type="number"
                                    className="flex-grow px-3 py-2 border rounded-md"
                                    placeholder="Health Score"
                                    value={healthscore}
                                    onChange={(e) => setHealthScore(e.target.value)}

                                />

                            </div>

                        </div>

                        <div className="mb-3">
                            <label className="block text-sm font-medium mb-1">Benefits</label>
                            <div className="flex items-center gap-2 mb-2">
                                <input
                                    type="text"
                                    className="flex-grow px-3 py-2 border rounded-md"
                                    placeholder="Enter a benefit (e.g., Plant-based, Low fat)"
                                    value={benefitsInput}
                                    onChange={(e) => setBenefitsInput(e.target.value)}
                                    onKeyPress={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            handleAddBenefit();
                                        }
                                    }}
                                />
                                <button
                                    type="button"
                                    className="px-3 py-2 bg-blue-600 text-white rounded-md"
                                    onClick={handleAddBenefit}
                                >
                                    Add
                                </button>
                            </div>

                            {benefits.length > 0 && (
                                <div className="flex flex-wrap gap-2">
                                    {benefits.map((benefit, index) => (
                                        <div
                                            key={index}
                                            className="px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-xs flex items-center gap-1"
                                        >
                                            {benefit}
                                            <button
                                                type="button"
                                                className="text-blue-600 hover:text-blue-800"
                                                onClick={() => handleRemoveBenefit(benefit)}
                                            >
                                                <X size={12} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="mb-3">
                            <label className="block text-sm font-medium mb-1">Images</label>
                            <div className="flex items-center gap-2 mb-2">
                                {uploadedImages.length > 0 ? (
                                    <div className="flex gap-2 flex-wrap">
                                        {uploadedImages.map((image, index) => (
                                            <div key={index} className="relative">
                                                <img
                                                    src={image}
                                                    alt={`Preview ${index}`}
                                                    className="h-16 w-16 object-cover rounded-md"
                                                />
                                                <button
                                                    onClick={() => handleRemoveImage(index)}
                                                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1"
                                                >
                                                    <X size={12} />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                ) : existingImageUrl ? (
                                    <div className="flex flex-col items-center gap-1">
                                        <img
                                            src={`${BASE_URL}/uploads/nutriimg/${existingImageUrl}`}
                                            alt="Current"
                                            className="h-16 w-16 object-cover rounded-md"
                                        />
                                        <span className="text-[10px] text-gray-400">Current — choose a file to replace</span>
                                    </div>
                                ) : (
                                    <div className="flex-grow px-3 py-2 border rounded-md flex items-center justify-center">
                                        <ImageIcon className="h-10 w-10 text-gray-400 dark:text-gray-500" />
                                    </div>
                                )}
                                <button
                                    type="button"
                                    className="px-3 py-2 bg-blue-600 text-white rounded-md"
                                    onClick={() => fileInputRef.current?.click()}
                                >
                                    Add
                                </button>
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    className="hidden"
                                    accept="image/*"
                                    onChange={handleFileChange}
                                    multiple
                                />
                            </div>
                        </div>

                        <div className="mb-4">
                            <div className="flex justify-between items-center">
                                <label className="block text-sm font-medium mb-1">Notes</label>
                                <button
                                    type="button"
                                    className="text-xs text-blue-600"
                                    onClick={() => setShowNotes(!showNotes)}
                                >
                                    {showNotes ? 'Hide' : 'Show'} Notes
                                </button>
                            </div>

                            {showNotes && (
                                <textarea
                                    className="w-full px-3 py-2 border rounded-md text-sm"
                                    placeholder="Add notes about this food item..."
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    rows={3}
                                />
                            )}
                        </div>

                        <div className="flex justify-end gap-2">
                            {editMode && (
                                <button
                                    type="button"
                                    className="px-4 py-2 bg-gray-500 text-white rounded-md text-sm"
                                    onClick={handleCancelEdit}
                                >
                                    Cancel
                                </button>
                            )}

                            <button
                                type="button"
                                className={`px-4 py-2 ${editMode ? 'bg-blue-600' : 'bg-green-600'} text-white rounded-md text-sm flex items-center gap-1`}
                                onClick={handleAddFoodItem}
                                disabled={isUploading}
                            >
                                {isUploading ? (
                                    "Uploading..."
                                ) : editMode ? (
                                    <><Save size={14} /> Save Changes</>
                                ) : (
                                    <><Plus size={14} /> Add Food</>
                                )}
                            </button>
                        </div>
                    </div>}


                    {/* Food Items List */}

                    <FoodList lastCatergory={category} onEditFood={handleEditFood} onDeleteFood={handleDeleteFood} />

                </div>
            </div>

            {/* Bottom Navigation */}
            <MobileAdminNav />
        </>
    );
}