import React, { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, useLocation } from "wouter";
import { PageHeader } from "../../components/layout/page-header";
import { MobileNav } from "../../components/layout/mobile-nav";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "../../components/ui/form";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../../components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs";
import { Input } from "../../components/ui/input";
import { Textarea } from "../../components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Button } from "../../components/ui/button";
import { useToast } from "../../hooks/use-toast";
import { apiRequest, queryClient, getQueryFn } from "../../lib/queryClient";
import { ChevronLeft, ChevronRight, Save, ImageIcon, Upload, FileText, X, Plus } from "lucide-react";
import { Switch } from "../../components/ui/switch";
import { Label } from "../../components/ui/label";
import { fetchOnBoardUserAttributes, onBoardFileUpload, onBoardProfileAttributeUpdates } from "../../services/LoginServices";
import { RENDER_URL } from "../../common/Urls";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../../components/ui/dialog";
import { ageFromDob } from "../../lib/utils";

// Define the interface for the user profile
export interface UserProfile {
  dob?: string;   // date of birth ("yyyy-MM-dd") — replaces the old free-typed age
  age?: number;   // legacy, still returned for clients who onboarded before DOB was collected
  gender?: string;
  profession?: string;
  location?: string;
  height?: number;
  weight?: number;
  waist?: number;
  hip?: number;
  chest?: number;
  neck?: number;
  biceps?: number;
  quadriceps?: number;
  dietType?: string;
  morningMeal?: string;
  breakfast?: string;
  lunch?: string;
  eveningSnack?: string;
  dinner?: string;
  skipMeals?: string;
  dietaryRestrictions?: string;
  dislikedFoods?: string;
  smokingDrinking?: string;
  sleepHours?: string;
  stressLevel?: string;
  activityLevel?: string;
  currentExercise?: string;
  workoutPreference?: string;
  workoutAvailability?: string;
  medicalConditions?: string;
  medications?: string;
  supplementWillingness?: string;
  recentBloodTest?: boolean;
  fitnessGoals?: string;
  biggestChallenge?: string;
  challengingHabits?: string;
  pastDietExperience?: string;
  pastCoachExperience?: string;
  motivation?: string;
}

// Required-string helper — every text/select field must be non-empty
const req = (label: string) => z.string({ required_error: `${label} is required` }).min(1, `${label} is required`);
// Required-number helper — every measurement field must be a positive number
const reqNum = (label: string) => z.number({ required_error: `${label} is required` }).min(1, `${label} is required`);

// Define the form validation schema using Zod.
// Every field is mandatory except uploadFileNames, which is a hidden,
// system-populated field (file upload itself stays optional).
const intakeFormSchema = z.object({
  dob: req("Date of birth").refine(
    v => {
      const age = ageFromDob(v);
      return age != null && age >= 13 && age <= 120;
    },
    { message: "Enter a valid date of birth (age 13–120)" },
  ),
  gender: req("Gender"),
  profession: req("Profession"),
  location: req("Location"),
  height: reqNum("Height"),
  weight: reqNum("Weight"),
  waist: reqNum("Waist"),
  hip: reqNum("Hip"),
  chest: reqNum("Chest"),
  neck: reqNum("Neck"),
  biceps: reqNum("Biceps"),
  quadriceps: reqNum("Quadriceps"),
  dietType: req("Diet type"),
  morningMeal: req("After waking up"),
  breakfast: req("Breakfast"),
  lunch: req("Lunch"),
  eveningSnack: req("Evening snack"),
  dinner: req("Dinner"),
  skipMeals: req("Skipped meals"),
  dietaryRestrictions: req("Dietary restrictions"),
  dislikedFoods: req("Disliked foods"),
  smokingDrinking: req("Smoking & drinking habits"),
  sleepHours: req("Sleep pattern"),
  stressLevel: req("Stress & schedule"),
  activityLevel: req("Activity level"),
  currentExercise: req("Current exercise routine"),
  workoutPreference: req("Workout preference"),
  workoutAvailability: req("Workout availability"),
  medicalConditions: req("Medical conditions"),
  medications: req("Medications"),
  supplementWillingness: req("Supplement willingness"),
  recentBloodTest: z.boolean({ required_error: "Recent blood test answer is required" }),
  uploadFileNames: z.string().optional(),
  fitnessGoals: req("Fitness goals"),
  biggestChallenge: req("Biggest challenge"),
  challengingHabits: req("Challenging habits"),
  pastDietExperience: req("Past diet experience"),
  pastCoachExperience: req("Past coaching experience"),
  motivation: req("Motivation")
});

type IntakeFormValues = z.infer<typeof intakeFormSchema>;

// Local storage key
const LOCAL_STORAGE_KEY = "clientIntakeFormData";

export default function IntakeFormPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("basic-info");

  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  //for storing the filename after files being uploaded
  const [uploadedFileNames, setUploadedFileNames] = useState<string>("");

  // Fetch existing profile data
  const { data: profileData, isLoading: profileLoading } = useQuery<UserProfile>({
    queryKey: ["onboarduser-attributes"],
    queryFn: () => fetchOnBoardUserAttributes(null).then((res: ApiResponse<UserProfile>) => res.data.data),
    staleTime: 5 * 60 * 1000,
  });

  // Profile is considered complete once the user has filled the key fields
  // (date of birth from Basic Info, height/weight from Measurements, fitnessGoals
  // from Goals). `age` is the legacy fallback for clients who onboarded before DOB.
  const isProfileComplete = !!((profileData?.dob || profileData?.age) && profileData?.height && profileData?.weight && profileData?.fitnessGoals);
  // Show onboarding/locked UI whenever profile is not yet complete
  const isOnboarding = profileData != null && !isProfileComplete;

  // Form setup
  const form = useForm<IntakeFormValues>({
    resolver: zodResolver(intakeFormSchema),
    defaultValues: {
      dob: undefined,
      gender: undefined,
      profession: undefined,
      location: undefined,
      height: undefined,
      weight: undefined,
      waist: undefined,
      hip: undefined,
      chest: undefined,
      neck: undefined,
      biceps: undefined,
      quadriceps: undefined,
      dietType: undefined,
      morningMeal: undefined,
      breakfast: undefined,
      lunch: undefined,
      eveningSnack: undefined,
      dinner: undefined,
      skipMeals: undefined,
      dietaryRestrictions: undefined,
      dislikedFoods: undefined,
      smokingDrinking: undefined,
      sleepHours: undefined,
      stressLevel: undefined,
      activityLevel: undefined,
      currentExercise: undefined,
      workoutPreference: undefined,
      workoutAvailability: undefined,
      medicalConditions: undefined,
      medications: undefined,
      supplementWillingness: undefined,
      recentBloodTest: false,
      uploadFileNames: undefined,
      fitnessGoals: undefined,
      biggestChallenge: undefined,
      challengingHabits: undefined,
      pastDietExperience: undefined,
      pastCoachExperience: undefined,
      motivation: undefined
    }
  });

  useEffect(() => {

    queryClient.invalidateQueries({ queryKey: ["onboarduser-attributes"] });

  }, []);

  // Load saved form data from localStorage on initial render
  useEffect(() => {
    const savedFormData = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (savedFormData) {
      try {
        const parsedData = JSON.parse(savedFormData);
        form.reset(parsedData);
      } catch (error) {
        console.error("Failed to parse saved form data", error);
      }
    }
  }, [form]);

  // Update form values when profile data is loaded
  useEffect(() => {

    if (profileData) {
      // Convert numeric fields and boolean fields
      const numericFields = ['height', 'weight', 'waist', 'hip', 'chest', 'neck', 'biceps', 'quadriceps'];
      const booleanFields = ['recentBloodTest'];

      const formattedData = Object.fromEntries(
        Object.entries(profileData).map(([key, value]) => {
          if (value === null) return [key, undefined];
          if (numericFields.includes(key)) return [key, Number(value)];
          if (booleanFields.includes(key)) return [key, Boolean(value)];
          return [key, value];
        })
      );

      form.reset(formattedData);
    }
  }, [profileData, form]);

  // Save form data to localStorage whenever it changes
  useEffect(() => {
    const subscription = form.watch((value) => {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(value));
    });
    return () => subscription.unsubscribe();
  }, [form]);

  // Submit profile update
  const updateProfileMutation = useMutation({
    mutationFn: async (data: IntakeFormValues) => {
      const res = await onBoardProfileAttributeUpdates(data);
      if (!res.data.success) {
        throw new Error(res.data.message || "Failed to save profile");
      }
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["onboarduser-attributes"] });
      localStorage.removeItem(LOCAL_STORAGE_KEY);
      toast({
        title: "Profile Updated",
        description: "Your information has been saved successfully.",
      });
      // Always go to dashboard after saving the final tab
      setLocation(RENDER_URL.STUDENT_DASHBOARD);
    },
    onError: (error) => {
      toast({
        title: "Update Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Form submission handler
  function onSubmit(data: IntakeFormValues) {
    updateProfileMutation.mutate(data);
  }

  // Which tab each field lives on, so a failed submit can jump straight to it
  const fieldTab: Record<string, string> = {
    dob: "basic-info", gender: "basic-info", profession: "basic-info", location: "basic-info",
    height: "measurements", weight: "measurements", waist: "measurements", hip: "measurements",
    chest: "measurements", neck: "measurements", biceps: "measurements", quadriceps: "measurements",
    dietType: "diet", morningMeal: "diet", breakfast: "diet", lunch: "diet", eveningSnack: "diet",
    dinner: "diet", skipMeals: "diet", dietaryRestrictions: "diet", dislikedFoods: "diet",
    smokingDrinking: "lifestyle", sleepHours: "lifestyle", stressLevel: "lifestyle",
    activityLevel: "lifestyle", currentExercise: "lifestyle", workoutPreference: "lifestyle",
    workoutAvailability: "lifestyle",
    medicalConditions: "medical", medications: "medical", supplementWillingness: "medical",
    recentBloodTest: "medical",
    fitnessGoals: "goals", biggestChallenge: "goals", challengingHabits: "goals",
    pastDietExperience: "goals", pastCoachExperience: "goals", motivation: "goals",
  };

  // If validation fails, jump to the tab with the first missing/invalid field
  // and focus it, instead of leaving the user stuck on "goals" with no clue why.
  function onInvalid(errors: Record<string, unknown>) {
    const firstField = Object.keys(errors)[0];
    if (!firstField) return;
    const targetTab = fieldTab[firstField];
    const message = (errors[firstField] as { message?: string } | undefined)?.message;
    toast({
      title: "Please complete required fields",
      description: message || `"${firstField}" is required.`,
      variant: "destructive",
    });
    if (targetTab && targetTab !== activeTab) {
      setActiveTab(targetTab);
    }
    // form.setFocus doesn't reliably reach custom controls (e.g. the Radix
    // Select trigger for gender/dietType/etc), so fall back to focusing
    // whatever the resolver actually marked invalid in the DOM.
    setTimeout(() => {
      const invalidEl = document.querySelector<HTMLElement>('[aria-invalid="true"]');
      if (invalidEl) {
        invalidEl.focus();
        invalidEl.scrollIntoView({ behavior: "smooth", block: "center" });
      } else {
        form.setFocus(firstField as keyof IntakeFormValues);
      }
    }, 100);
  }

  // Tab navigation
  const tabs = [
    { id: "basic-info", label: "Basic Info" },
    { id: "measurements", label: "Body stats" },
    { id: "diet", label: "Diet" },
    { id: "lifestyle", label: "Lifestyle" },
    { id: "medical", label: "Medical" },
    { id: "goals", label: "Goals" },
  ];

  const [isSavingTab, setIsSavingTab] = useState(false);

  /** Silently save the current form state to the DB, then advance the tab */
  const nextTab = async (e?: React.MouseEvent) => {
    e?.preventDefault();
    setIsSavingTab(true);
    try {
      await onBoardProfileAttributeUpdates(form.getValues());
      queryClient.invalidateQueries({ queryKey: ["onboarduser-attributes"] });
    } catch {
      // Non-blocking — still advance so the user isn't stuck
    } finally {
      setIsSavingTab(false);
    }
    const currentIndex = tabs.findIndex(tab => tab.id === activeTab);
    if (currentIndex < tabs.length - 1) {
      setActiveTab(tabs[currentIndex + 1].id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const prevTab = () => {
    const currentIndex = tabs.findIndex(tab => tab.id === activeTab);
    if (currentIndex > 0) {
      setActiveTab(tabs[currentIndex - 1].id);
    } else if (!isOnboarding) {
      // Only allow going back to dashboard if profile is already complete
      setLocation(RENDER_URL.STUDENT_DASHBOARD);
    }
  };

  /*
  author basil1112 
  file upload handle funtions  
  */
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    // Convert FileList to array and add to existing files
    const newFiles: File[] = Array.from(files);
    setUploadedFiles(prev => [...prev, ...newFiles]);
  };

  const handleRemoveFile = (index: number) => {
    setUploadedFiles(prev => prev.filter((_, i) => i !== index));
  };

  // Create mutation for file upload
  const uploadMutation = useMutation<ApiResponse<unknown>, Error, FormData>({
    mutationFn: (files: FormData) => {
      return onBoardFileUpload(files);
    },
    onSuccess: (response: ApiResponse<unknown>) => {
      if (response?.data?.data && Array.isArray(response.data.data)) {
        setUploadedFileNames(response.data!.data.join(","));
        form.setValue('uploadFileNames', response.data.data.join(","));
        setUploadedFiles([]);
        setShowUploadDialog(false);
      }
    },
    onError: (error) => {
      console.error('Upload error:', error);
    }
  });

  const handleUploadFiles = () => {
    if (uploadedFiles.length === 0) return;

    const formData = new FormData();
    uploadedFiles.forEach((file) => {
      formData.append('files', file);
    });

    uploadMutation.mutate(formData);
  };


  return (
    <div className="studio intake flex-1 flex flex-col h-full overflow-hidden">
      {isOnboarding ? (
        <header className="flex-shrink-0 bg-gradient-to-r from-teal-700 to-teal-600 px-4 py-5 sm:px-6">
          <p className="text-teal-200 text-xs font-semibold uppercase tracking-wide">FitwithPK · Step {tabs.findIndex(tab => tab.id === activeTab) + 1} of {tabs.length}</p>
          <h1 className="text-white text-xl font-bold mt-1">Let's set up your profile</h1>
          <p className="text-teal-100 text-sm mt-1">Complete all sections so your coach can personalise your plan.</p>
        </header>
      ) : (
        <PageHeader
          title="Update Profile"
          subtitle="Tell us about yourself"
          onBack={() => setLocation(RENDER_URL.STUDENT_DASHBOARD)}
          right={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                queryClient.invalidateQueries({ queryKey: ["onboarduser-attributes"] });
              }}
              className="flex items-center gap-1"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
                <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                <path d="M16 16h5v5" />
              </svg>
              Refresh
            </Button>
          }
        />
      )}

      <main className="flex-1 overflow-y-auto pb-20 bg-gray-50 dark:bg-gray-950">
        <div className="max-w-3xl mx-auto p-4 sm:p-6">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit, onInvalid)} className="space-y-6">
              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsList className="grid grid-cols-3 sm:grid-cols-6 mb-4 h-auto gap-1 rounded-xl">
                  {tabs.map(tab => (
                    <TabsTrigger key={tab.id} value={tab.id} className="text-xs py-3 px-1 rounded-lg data-[state=active]:bg-teal-800 data-[state=active]:text-white">
                      {tab.label}
                    </TabsTrigger>
                  ))}
                </TabsList>

                {/* Basic Information */}
                <TabsContent value="basic-info">
                  <Card>
                    <CardHeader>
                      <CardTitle>Personal Information</CardTitle>
                      <CardDescription>
                        Please provide your basic personal information
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <FormField
                        control={form.control}
                        name="dob"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Date of Birth</FormLabel>
                            <FormControl>
                              <Input
                                type="date"
                                max={new Date().toISOString().split("T")[0]}
                                {...field}
                                value={field.value || ''}
                              />
                            </FormControl>
                            {ageFromDob(field.value) != null && (
                              <FormDescription>Age: {ageFromDob(field.value)}</FormDescription>
                            )}
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="gender"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Gender</FormLabel>
                            <Select
                              onValueChange={field.onChange}
                              defaultValue={field.value || undefined}
                              value={field.value || undefined}
                            >
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select gender" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="male">Male</SelectItem>
                                <SelectItem value="female">Female</SelectItem>
                                <SelectItem value="non-binary">Non-binary</SelectItem>
                                <SelectItem value="other">Other</SelectItem>
                                <SelectItem value="prefer-not-to-say">Prefer not to say</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="profession"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Profession</FormLabel>
                            <FormControl>
                              <Input placeholder="Your profession or occupation" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="location"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Location</FormLabel>
                            <FormControl>
                              <Input placeholder="City, Country" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Measurements */}
                <TabsContent value="measurements">
                  <Card>
                    <CardHeader>
                      <CardTitle>Body Measurements</CardTitle>
                      <CardDescription>
                        Track your physical measurements for progress tracking
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          Not sure how to measure? Watch this quick demo:
                        </p>
                        <div className="aspect-video w-full rounded-lg overflow-hidden border">
                          <iframe
                            className="w-full h-full"
                            src="https://www.youtube.com/embed/3OrwgRdGnTs"
                            title="How to take your body measurements"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          />
                        </div>
                      </div>

                      <FormField
                        control={form.control}
                        name="height"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Height (cm)</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                placeholder="Height in centimeters"
                                {...field}
                                onChange={e => field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)}
                                value={field.value || ''}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="weight"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Weight (kg)</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                placeholder="Weight in kilograms"
                                step="0.1"
                                {...field}
                                onChange={e => field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)}
                                value={field.value || ''}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <div className="grid grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name="waist"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Waist (cm)</FormLabel>
                              <FormControl>
                                <Input
                                  type="number"
                                  placeholder="Waist circumference"
                                  step="0.1"
                                  {...field}
                                  onChange={e => field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)}
                                  value={field.value || ''}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="hip"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Hip (cm)</FormLabel>
                              <FormControl>
                                <Input
                                  type="number"
                                  placeholder="Hip circumference"
                                  step="0.1"
                                  {...field}
                                  onChange={e => field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)}
                                  value={field.value || ''}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name="chest"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Chest (cm)</FormLabel>
                              <FormControl>
                                <Input
                                  type="number"
                                  placeholder="Chest circumference"
                                  step="0.1"
                                  {...field}
                                  onChange={e => field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)}
                                  value={field.value || ''}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="neck"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Neck (cm)</FormLabel>
                              <FormControl>
                                <Input
                                  type="number"
                                  placeholder="Neck circumference"
                                  step="0.1"
                                  {...field}
                                  onChange={e => field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)}
                                  value={field.value || ''}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name="biceps"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Biceps (cm)</FormLabel>
                              <FormControl>
                                <Input
                                  type="number"
                                  placeholder="Biceps circumference"
                                  step="0.1"
                                  {...field}
                                  onChange={e => field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)}
                                  value={field.value || ''}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="quadriceps"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Thighs (cm)</FormLabel>
                              <FormControl>
                                <Input
                                  type="number"
                                  placeholder="Thigh circumference"
                                  step="0.1"
                                  {...field}
                                  onChange={e => field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)}
                                  value={field.value || ''}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Diet Information */}
                <TabsContent value="diet">
                  <Card>
                    <CardHeader>
                      <CardTitle>Diet Information</CardTitle>
                      <CardDescription>
                        Tell us about your eating habits and preferences
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <FormField
                        control={form.control}
                        name="dietType"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Diet Type</FormLabel>
                            <Select
                              onValueChange={field.onChange}
                              defaultValue={field.value || undefined}
                              value={field.value || undefined}
                            >
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select your diet type" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="non-vegetarian">Non-Vegetarian</SelectItem>
                                <SelectItem value="vegetarian">Vegetarian</SelectItem>
                                <SelectItem value="vegan">Vegan</SelectItem>
                                <SelectItem value="eggetarian">Eggetarian</SelectItem>
                                <SelectItem value="pescatarian">Pescatarian</SelectItem>
                                <SelectItem value="other">Other</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="morningMeal"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>After waking up</FormLabel>
                            <FormControl>
                              <Textarea placeholder="What do you typically consume after waking up?" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="breakfast"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Breakfast</FormLabel>
                            <FormControl>
                              <Textarea placeholder="What do you typically have for breakfast?" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="lunch"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Lunch</FormLabel>
                            <FormControl>
                              <Textarea placeholder="What do you typically have for lunch?" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="eveningSnack"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Evening Snack</FormLabel>
                            <FormControl>
                              <Textarea placeholder="What do you typically have as an evening snack?" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="dinner"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Dinner</FormLabel>
                            <FormControl>
                              <Textarea placeholder="What do you typically have for dinner?" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="skipMeals"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Do you skip any meals?</FormLabel>
                            <FormControl>
                              <Input placeholder="Which meals do you skip, if any?" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="dietaryRestrictions"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Dietary Restrictions</FormLabel>
                            <FormControl>
                              <Textarea placeholder="Any allergies, intolerances, or dietary restrictions?" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="dislikedFoods"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Foods You Dislike</FormLabel>
                            <FormControl>
                              <Textarea placeholder="What foods do you dislike or want to avoid?" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Lifestyle */}
                <TabsContent value="lifestyle">
                  <Card>
                    <CardHeader>
                      <CardTitle>Lifestyle</CardTitle>
                      <CardDescription>
                        Tell us about your lifestyle and daily activities
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <FormField
                        control={form.control}
                        name="smokingDrinking"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Smoking & Drinking Habits</FormLabel>
                            <FormControl>
                              <Textarea placeholder="Do you smoke or drink? If yes, what is the frequency?" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="sleepHours"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Sleep Pattern</FormLabel>
                            <FormControl>
                              <Textarea placeholder="How many hours of sleep do you get on average? Is it restful?" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="stressLevel"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Stress & Schedule</FormLabel>
                            <FormControl>
                              <Textarea placeholder="Do you have a busy or stressful schedule that impacts your eating or exercise habits?" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="activityLevel"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Daily Activity Level</FormLabel>
                            <Select
                              onValueChange={field.onChange}
                              defaultValue={field.value || undefined}
                              value={field.value || undefined}
                            >
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select your activity level" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="sedentary">Sedentary (little to no exercise)</SelectItem>
                                <SelectItem value="lightly-active">Lightly Active (light exercise 1-3 days/week)</SelectItem>
                                <SelectItem value="moderately-active">Moderately Active (moderate exercise 3-5 days/week)</SelectItem>
                                <SelectItem value="very-active">Very Active (hard exercise 6-7 days/week)</SelectItem>
                                <SelectItem value="super-active">Super Active (very hard exercise & physical job)</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="currentExercise"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Current Exercise Routine</FormLabel>
                            <FormControl>
                              <Textarea placeholder="Do you currently exercise? If yes, what kind of exercise and how often?" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="workoutPreference"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Workout Preference</FormLabel>
                            <Select
                              onValueChange={field.onChange}
                              defaultValue={field.value || undefined}
                              value={field.value || undefined}
                            >
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select your preference" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="gym">Gym</SelectItem>
                                <SelectItem value="home">Home</SelectItem>
                                <SelectItem value="both">Both</SelectItem>
                                <SelectItem value="outdoor">Outdoor</SelectItem>
                                <SelectItem value="no-preference">No Preference</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="workoutAvailability"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Time Available for Workouts</FormLabel>
                            <FormControl>
                              <Input placeholder="How many days/hours a day can you allocate for workouts?" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Medical Information */}
                <TabsContent value="medical">
                  <Card>
                    <CardHeader>
                      <CardTitle>Medical Information</CardTitle>
                      <CardDescription>
                        Please provide information about your health conditions
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <FormField
                        control={form.control}
                        name="medicalConditions"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Medical Conditions</FormLabel>
                            <FormControl>
                              <Textarea placeholder="Any existing medical conditions, e.g., diabetes, high blood pressure, thyroid, PCOS, PCOD, etc." {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="medications"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Current Medications</FormLabel>
                            <FormControl>
                              <Textarea placeholder="Are you taking any medications or supplements?" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="supplementWillingness"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Supplements</FormLabel>
                            <FormControl>
                              <Textarea placeholder="Are you willing to take any supplements if required? If not, please specify why." {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="recentBloodTest"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                            <div className="space-y-0.5">
                              <FormLabel className="text-base">Recent Blood Test</FormLabel>
                              <FormDescription>
                                Have you had a blood test recently?
                              </FormDescription>
                            </div>
                            <FormControl>
                              <Switch
                                checked={field.value || false}
                                onCheckedChange={field.onChange}
                              />
                            </FormControl>
                          </FormItem>
                        )}
                      />

                      <div
                        className="flex flex-row items-center justify-between rounded-lg border p-4 cursor-pointer hover:bg-gray-50 transition-colors"
                        onClick={() => setShowUploadDialog(true)}
                      >
                        <div className="flex items-center gap-2">
                          <Upload className="h-4 w-4 text-gray-500" />
                          <span>Upload Files</span>
                        </div>
                        <ChevronRight className="h-4 w-4 text-gray-400" />
                      </div>

                      {/* Hidden Input for Form */}
                      <FormField
                        control={form.control}
                        name="uploadFileNames"
                        render={({ field }) => (
                          <Input {...field} value={field.value || ''} type="hidden" />
                        )}
                      />


                      {uploadedFileNames.length > 0 && (
                        <div className="space-y-2 mt-2">
                          {uploadedFileNames.split(",").map((fileName, index) => (
                            <div
                              key={index}
                              className="flex items-center justify-between p-3 border rounded-lg bg-gray-50"
                            >
                              <div className="flex items-center gap-3">
                                {fileName.endsWith('.pdf') ? (
                                  <FileText className="h-5 w-5 text-red-500" />
                                ) : (
                                  <ImageIcon className="h-5 w-5 text-teal-500" />
                                )}
                                <span className="text-sm  truncate max-w-[180px]">
                                  {fileName}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Goals and Challenges */}
                <TabsContent value="goals">
                  <Card>
                    <CardHeader>
                      <CardTitle>Goals and Challenges</CardTitle>
                      <CardDescription>
                        Tell us about your fitness goals and challenges
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <FormField
                        control={form.control}
                        name="fitnessGoals"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Fitness Goals</FormLabel>
                            <FormControl>
                              <Textarea placeholder="Health and Fitness goals (e.g. weight loss/management, muscle gain, energy boost/improved stamina, better overall health, etc)" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="biggestChallenge"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Biggest Challenge</FormLabel>
                            <FormControl>
                              <Textarea placeholder="What do you see as your biggest challenge to achieving your health goals? (e.g. time, motivation, cravings)" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="challengingHabits"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Challenging Habits</FormLabel>
                            <FormControl>
                              <Textarea placeholder="Any habits you struggle with that may impact your progress?" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="pastDietExperience"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Past Diet Experience</FormLabel>
                            <FormControl>
                              <Textarea placeholder="Have you followed any diets in the past? What was your experience?" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="pastCoachExperience"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Past Coaching Experience</FormLabel>
                            <FormControl>
                              <Textarea placeholder="Have you worked with a nutritionist or fitness coach before? What worked and what didn't?" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="motivation"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Motivation</FormLabel>
                            <FormControl>
                              <Textarea placeholder="What motivates you to stay healthy? (e.g. family, self-care, specific event?)" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>

              <div className="flex justify-between pt-4">
                {/* Hide back/cancel on the first tab during onboarding */}
                {!(isOnboarding && activeTab === "basic-info") ? (
                  <Button type="button" variant="outline" onClick={prevTab}>
                    <ChevronLeft className="h-4 w-4 mr-2" />
                    {activeTab === "basic-info" ? "Cancel" : "Previous"}
                  </Button>
                ) : (
                  <div /> /* spacer so Next stays right-aligned */
                )}

                {activeTab === "goals" ? (
                  <Button
                    type="submit"
                    disabled={updateProfileMutation.isPending}
                  >
                    <Save className="h-4 w-4 mr-2" />
                    {updateProfileMutation.isPending
                      ? "Saving..."
                      : isOnboarding ? "Complete Setup" : "Save Profile"}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={(e) => nextTab(e)}
                    disabled={isSavingTab}
                  >
                    {isSavingTab ? "Saving…" : "Next"}
                    {!isSavingTab && <ChevronRight className="h-4 w-4 ml-2" />}
                  </Button>
                )}
              </div>
            </form>
          </Form>
        </div>
      </main>


      {/* author basil1112  
      upload medical report and blood report 
       */}

      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        multiple
        accept="image/*,.pdf"
        onChange={handleFileChange}
      />

      {/* todo */}
      <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>Upload Files</DialogTitle>
            <DialogDescription>You can upload multiple files at once</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {uploadedFiles.length > 0 ? (
              <div className="space-y-4">
                {/* File list container with scrolling */}
                <div className={`${uploadedFiles.length > 6 ? 'max-h-[50vh] overflow-y-auto pr-2' : ''}`}>
                  <div className="space-y-2">
                    {uploadedFiles.map((file, index) => (
                      <div key={index} className="flex items-center justify-between p-2 border rounded-md">
                        <div className="flex items-center gap-3">
                          {file.type.startsWith('image/') ? (
                            <ImageIcon className="h-5 w-5 text-gray-500" />
                          ) : (
                            <FileText className="h-5 w-5 text-gray-500" />
                          )}
                          <span className="text-sm truncate max-w-[200px]">
                            {file.name}
                          </span>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 rounded-full"
                          onClick={() => handleRemoveFile(index)}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add More Files
                </Button>
              </div>
            ) : (
              <div
                className="border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-md p-8 text-center cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                onClick={() => fileInputRef.current?.click()}
              >
                <div className="flex flex-col items-center justify-center gap-2">
                  <Upload className="h-10 w-10 text-gray-400 dark:text-gray-500" />
                  <div className="text-sm text-gray-600 dark:text-gray-400">
                    Click to select files
                  </div>
                  <div className="text-xs text-gray-500 dark:text-gray-500">
                    Supports JPG, PNG, PDF, etc. (multiple files allowed)
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setUploadedFiles([]);
                  setShowUploadDialog(false);
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={uploadedFiles.length === 0}
                onClick={handleUploadFiles}
              >
                Upload Files
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {!isOnboarding && <MobileNav />}
    </div>
  );
}