import { NotificationPopover } from "./notifications-page";
import "../routine.css";
import {getWeeklyUpdate} from "../../services/UpdateServices";
import {chronologicalMeasurements} from "../../lib/coachMeasurements";
import {progress as goalProgress} from "../../lib/weeklyReview";
import {RENDER_URL} from "../../common/Urls";
import {useNavigate} from "react-router-dom";
import moment from "moment";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import React, { useState, useEffect } from "react";
import { useAuth } from "../../hooks/use-auth";
import { MobileNav } from "../../components/layout/mobile-nav";
import { PageHeader } from "../../components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Progress } from "../../components/ui/progress";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { apiRequest } from "../../lib/queryClient";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose
} from "../../components/ui/dialog";
import { Settings, PencilIcon, Award, HeartPulse, Terminal, Mail, Phone, ArrowLeft, EuroIcon, Wallet2Icon, HandCoins } from "lucide-react";
import { Facebook, Instagram, Twitter, Linkedin, Youtube, Globe } from 'lucide-react';
import { format } from "date-fns";
import { ThemeSettings } from "../../components/theme-settings";
import { useToast } from "../../hooks/use-toast";
import { getLoggedUserDetails, getMyCoachDetails } from "../../services/ProfileService";
import { ICoach } from "../../interface/models/Coach";
import { BASE_URL, UNITS } from "../../common/Constant";
import { setBaseUrl } from "../../services/HttpService"
import { IUser } from "../../interface/models/User";
import toast from "react-hot-toast";

type GoalType = "weight-loss" | "muscle-gain" | "maintenance";

export default function ProfilePage() {
  const { user, logoutMutation } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"profile" | "coach">("profile");
  const [themeSettingsOpen, setThemeSettingsOpen] = useState(false);
  const [showGoalDialog, setShowGoalDialog] = useState(false);
  const [goalWeight, setGoalWeight] = useState("");
  const [goalType, setGoalType] = useState<"weight-loss" | "muscle-gain" | "maintenance">("weight-loss");
  const [showTestimonialForm, setShowTestimonialForm] = useState(false);
  const [testimonialText, setTestimonialText] = useState("");
  const [testimonialRating, setTestimonialRating] = useState(5);
  const [profilePhotoPreview, setProfilePhotoPreview] = useState<string | null>(null);
  const [testimonialPhotos, setTestimonialPhotos] = useState<string[]>([]);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [showProfilePhotoPreview, setShowProfilePhotoPreview] = useState(false);

  /**
     * author : basil1112
     * set up base url
     */
  useEffect(() => {
    setBaseUrl(BASE_URL);
  }, []);


  // Fetch user's body measurements
  const { data: myCoachDetails } = useQuery<ICoach>({
    queryKey: ["get_coach",user?.info?.IdUser],
    queryFn: () => getMyCoachDetails(0).then((res: ApiResponse<ICoach>) => res.data.data)
  });

  const { data: loggedUserDetails,isLoading:loadingProfile,refetch:retryProfile } = useQuery<Partial<IUser> | null | undefined>({
    queryKey: ["get_mydetails",user?.info?.IdUser],
    queryFn: async () => {
      try {
        const res = await getLoggedUserDetails(0) as ApiResponse<Partial<IUser[]>>;
        if (Array.isArray(res.data.data) && res.data.data.length > 0) {
          return res.data.data[0];
        }
        return null;
      } catch (error) {
        console.log("error handling", error);
        return undefined; // Now matches the type
      }
    }
  });






  const handleLogout = () => {
    logoutMutation.mutate();
  };



  const RenderCertifications = () => {
    return (
      <div className="space-y-6">
        {myCoachDetails?.ProfessionalDetails?.certifications.map((certification, index) => (
          <div key={index} className="flex items-start">
            <div className="w-8 h-8 rounded-full bg-primary-100 dark:bg-primary-900/30 flex-shrink-0 flex items-center justify-center">
              <Award className="h-4 w-4 text-primary-600 dark:text-primary-400" />
            </div>
            <div className="ml-3 flex-1">
              <h4 className="font-medium text-gray-800 dark:text-gray-200">
                {certification.name}
              </h4>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-2">
                {certification.centre}
              </p>

              <div className="rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700">
                <img
                  src={`${BASE_URL}${certification.file_url}`}
                  alt={`${certification.name} Certificate`}
                  className="w-full h-auto object-cover"
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  };


  const RenderSpecializations = () => {
    // Array of color classes for light and dark mode
    const colorClasses = [

      {
        light: 'bg-secondary-100 text-secondary-800',
        dark: 'dark:bg-secondary-900/30 dark:text-secondary-300'
      },
      {
        light: 'bg-amber-100 text-amber-800',
        dark: 'dark:bg-amber-900/30 dark:text-amber-300'
      },
      {
        light: 'bg-emerald-100 text-emerald-800',
        dark: 'dark:bg-emerald-900/30 dark:text-emerald-300'
      },
      {
        light: 'bg-blue-100 text-blue-800',
        dark: 'dark:bg-blue-900/30 dark:text-blue-300'
      },
      {
        light: 'bg-purple-100 text-purple-800',
        dark: 'dark:bg-purple-900/30 dark:text-purple-300'
      },
      {
        light: 'bg-rose-100 text-rose-800',
        dark: 'dark:bg-rose-900/30 dark:text-rose-300'
      },
      {
        light: 'bg-indigo-100 text-indigo-800',
        dark: 'dark:bg-indigo-900/30 dark:text-indigo-300'
      }
    ];

    return (
      <div className="flex flex-wrap gap-2">
        {myCoachDetails?.ProfessionalDetails?.specializations.map((specialization, index) => {
          const colorIndex = index % colorClasses.length;
          const colors = colorClasses[colorIndex];
          return (
            <div
              key={index}
              className={`rounded-full px-3 py-1 text-sm font-medium ${colors.light} ${colors.dark}`}
            >
              {specialization}
            </div>
          );
        })}
      </div>
    );
  };


  const navigate=useNavigate();
  const {data:measurements=[]}=useQuery({
    queryKey:["profile-measures",user?.info?.IdUser],enabled:!!user,
    queryFn:async()=>{
      const res=await getWeeklyUpdate({limited:false});
      return chronologicalMeasurements(Array.isArray(res.data.data)?res.data.data:[]);
    }
  });
  const latest=measurements.at(-1);
  const bio=loggedUserDetails?.OnBoardUserAttributes;
  const body=loggedUserDetails?.MainBodyAttributes;
  const start=measurements[0]?.Weight??bio?.weight??body?.weight;
  const current=latest?.Weight??body?.weight??bio?.weight;
  const target=Number(goalWeight||body?.target_weight)||undefined;
  const pct=goalProgress(start,current,target);
  const end=loggedUserDetails?.EndDate?moment(loggedUserDetails.EndDate):null;
  const name=[loggedUserDetails?.FirstName,loggedUserDetails?.LastName].filter(Boolean).join(" ");
  useEffect(()=>()=>{if(profilePhotoPreview)URL.revokeObjectURL(profilePhotoPreview)},[profilePhotoPreview]);

  return (
    <div className="rt-page rt-profile">
      <header className="rt-head"><div className="rt-wrap">
        <h1>My profile</h1>
        <div className="rt-switch">
          <button aria-pressed={activeTab==="profile"} onClick={()=>setActiveTab("profile")}>Personal</button>
          <button aria-pressed={activeTab==="coach"} onClick={()=>setActiveTab("coach")}>My coach</button>
        </div>
      </div></header>
      <main key={activeTab}><div className="rt-wrap">
        <Tabs value={activeTab}>
          <TabsContent value="profile" className="rt-stack">
            {loadingProfile?<p>Loading profile…</p>:!loggedUserDetails?<button onClick={()=>retryProfile()}>Couldn’t load your profile. Retry</button>:<>
            <section className="rt-banner">
              <div className="rt-identity">
                <button className="rt-avatar" aria-label="Profile photo preview" onClick={()=>profilePhotoPreview?setShowProfilePhotoPreview(true):document.getElementById("profile-photo-input")?.click()}>
                  {profilePhotoPreview?<img src={profilePhotoPreview} alt="Preview"/>:name[0]?.toUpperCase()||"—"}
                </button>
                <div><h2>{name||"My account"}</h2><p>{user?.info?.guestFeatures ? "Guest account" : loggedUserDetails.EmailID}</p>
                  <label className="rt-photo">Preview photo
                    <input hidden id="profile-photo-input" type="file" accept="image/*" onChange={e=>{
                      const file=e.target.files?.[0];if(file)setProfilePhotoPreview(URL.createObjectURL(file));
                    }}/>
                  </label>
                </div>
              </div>
              <div className="rt-body">
                <div>Weight<b>{current?current+" kg":"—"}</b></div>
                <div>Height<b>{(body?.height||bio?.height)?(body?.height||bio?.height)+" cm":"—"}</b></div>
                <div>Body fat<b>{latest?.BodyFat!=null?latest.BodyFat+"%":"—"}</b></div>
              </div>
            </section>
            <section className="rt-card">
              <div className="rt-row"><h2>Fitness goal</h2><button className="rt-link" onClick={()=>setShowGoalDialog(true)}>Edit goal</button></div>
              <p>{goalWeight?({"weight-loss":"Weight loss","muscle-gain":"Muscle gain",maintenance:"Maintenance"})[goalType]:bio?.fitnessGoals||"No goal recorded"}</p>
              {pct!=null&&<progress aria-label="Progress toward weight goal" max={100} value={pct}/>}
              <div className="rt-row"><span>Start {start?start+" kg":"—"}</span><b>{pct!=null?pct+"%":""}</b><span>Goal {target?target+" kg":"—"}</span></div>
              {!!goalWeight&&<small>Personal preview for this session</small>}
            </section>
            <section className="rt-card">
              <div className="rt-row"><h2>{loggedUserDetails.PlanName||"No plan assigned"}</h2>
                {end?.isValid()&&<b>{end.isBefore(moment(),"day")?"Ended":"Ends"} {end.format("D MMM YYYY")}</b>}</div>
              <p>{loggedUserDetails.PlanDescription}</p>
              <div className="rt-row"><span>{loggedUserDetails.Price!=null?"€"+loggedUserDetails.Price:""} {loggedUserDetails.BillingCycle}</span>
                <button className="rt-link" onClick={()=>setActiveTab("coach")}>View coach</button>
              </div>
            </section>
            {/* Contact Info */}
            <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900">
              <CardHeader className="px-5 py-4 border-b border-gray-100 dark:border-gray-800">
                <CardTitle className="text-base font-medium text-gray-800 dark:text-gray-200">Contact Information</CardTitle>
              </CardHeader>

              <div className="p-5 space-y-4">
                <div className="flex items-center">
                  <Mail className="h-5 w-5 text-gray-400 mr-3" />
                  <div>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Email</p>
                    <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{loggedUserDetails?.EmailID || "—"}</p>
                  </div>
                </div>

                <div className="flex items-center">
                  <Phone className="h-5 w-5 text-gray-400 mr-3" />
                  <div>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Phone</p>
                    <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{loggedUserDetails?.Mobile || "—"}</p>
                  </div>
                </div>
              </div>
            </Card>

            </>}
            <section className="rt-card">
              <h2>Settings</h2>
              <div className="rt-links">
                <button onClick={()=>navigate(RENDER_URL.STUDENT_HABITS)}>My habits</button>
                <button onClick={()=>navigate(RENDER_URL.STUDENT_SUPPLEMENTS)}>Supplements</button>
                <NotificationPopover profile />
                <button onClick={()=>setThemeSettingsOpen(true)}>Theme & appearance</button>
                {!user?.info?.guestFeatures && <button onClick={()=>navigate(RENDER_URL.STUDENT_ONBOARD)}>Intake form</button>}
                <button disabled={logoutMutation.isPending} onClick={handleLogout}>{logoutMutation.isPending?"Logging out…":"Log out"}</button>
              </div>
            </section>
          </TabsContent>
          {/* Coach portfolio */}
          {<TabsContent value="coach" className="mt-0 p-0" style={{ height: "calc(100dvh - 235px)" }}>
              <iframe
                src="https://portfolio.fitwithpk.com/"
                className="w-full h-full border-0"
                title="Coach Portfolio"
                allow="fullscreen"
              />
            </TabsContent>}

          {/* {coach basil details } */}
          {false && myCoachDetails &&
            <TabsContent value="coach" className="mt-0 space-y-6">
              {/* Coach Info */}
              <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900 overflow-hidden">
                <div className="relative h-48 overflow-hidden">
                  <img
                    src={`${BASE_URL}${myCoachDetails?.BasicDetails?.banner_image}`}
                    alt="Fitness background"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-primary-600/80 to-secondary-600/80"></div>
                  <div className="absolute left-0 right-0 bottom-0 h-24 bg-gradient-to-t from-black/70 to-transparent"></div>
                </div>

                <div className="relative px-6 pb-6">
                  <div className="flex flex-col items-center -mt-16">
                    <div className="w-32 h-32 rounded-full border-4 border-white dark:border-gray-900 overflow-hidden bg-white dark:bg-gray-800">
                      <img
                        src={`${BASE_URL}${myCoachDetails?.BasicDetails?.profile_picture}`}
                        alt="Coach PK"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <h2 className="mt-4 text-2xl font-bold text-gray-900 dark:text-gray-100">{myCoachDetails?.CoachName}</h2>
                    <p className="text-gray-500 dark:text-gray-400">{myCoachDetails?.BasicDetails?.subject}</p>

                    <div className="flex items-center mt-2 mb-4">
                      <div className="flex items-center text-amber-500">
                        <svg fill="currentColor" className="w-4 h-4" viewBox="0 0 24 24">
                          <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"></path>
                        </svg>
                        <svg fill="currentColor" className="w-4 h-4" viewBox="0 0 24 24">
                          <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"></path>
                        </svg>
                        <svg fill="currentColor" className="w-4 h-4" viewBox="0 0 24 24">
                          <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"></path>
                        </svg>
                        <svg fill="currentColor" className="w-4 h-4" viewBox="0 0 24 24">
                          <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"></path>
                        </svg>
                        <svg fill="currentColor" className="w-4 h-4" viewBox="0 0 24 24">
                          <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"></path>
                        </svg>
                      </div>
                      <span className="ml-2 text-gray-600 dark:text-gray-400 text-sm">5.0 (124 reviews)</span>
                    </div>

                    <div className="flex flex-wrap justify-center gap-2 mb-4">
                      <Button variant="secondary" size="sm" className="gap-1 rounded-full">
                        <Mail className="h-4 w-4" />
                        <span>Message</span>
                      </Button>
                      <Button variant="outline" size="sm" className="gap-1 rounded-full" onClick={() => {
                        console.log(myCoachDetails?.BasicDetails?.phone);
                      }}>
                        <Phone className="h-4 w-4" />
                        <span>Call</span>
                      </Button>

                    </div>
                    <div className="flex flex-wrap justify-center gap-2 mb-4">
                      {myCoachDetails?.BasicDetails?.social_media?.map((social, index) => {
                        // Determine the appropriate icon based on the platform
                        let IconComponent;
                        switch (social.platform.toLowerCase()) {
                          case 'facebook':
                            IconComponent = Facebook;
                            break;
                          case 'instagram':
                            IconComponent = Instagram;
                            break;
                          case 'twitter':
                            IconComponent = Twitter;
                            break;
                          case 'linkedin':
                            IconComponent = Linkedin;
                            break;
                          case 'youtube':
                            IconComponent = Youtube;
                            break;
                          default:
                            IconComponent = Globe; // Default icon for unknown platforms
                        }

                        return (
                          <a
                            key={index}
                            href={social.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <Button variant="outline" size="sm" className="rounded-full">
                              <span>
                                <IconComponent className="h-4 w-4" />
                              </span>
                            </Button>
                          </a>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </Card>

              {/* About */}
              <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900">
                <CardContent className="p-5">
                  <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-3">About</h3>
                  <p className="text-gray-600 dark:text-gray-400 mb-4">
                    {myCoachDetails?.ProfessionalDetails?.about}
                  </p>
                </CardContent>
              </Card>

              {/* Certifications */}
              <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900">
                <CardContent className="p-5">
                  <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-3">Certifications</h3>
                  <div className="space-y-6">

                    {RenderCertifications()}
                  </div>
                </CardContent>
              </Card>

              {/* Specialties */}
              <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900">
                <CardContent className="p-5">
                  <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-3">Specialties</h3>
                  {RenderSpecializations()}
                </CardContent>
              </Card>

              {/* Testimonials */}
              <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900">
                <CardContent className="p-5">
                  <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-3">Client Testimonials</h3>
                  <div className="space-y-5">
                    <div className="p-4 rounded-lg bg-gray-50 dark:bg-gray-800">
                      <div className="flex items-center mb-2">
                        <div className="w-8 h-8 rounded-full bg-primary-500 flex items-center justify-center text-white">
                          <span className="text-xs font-bold">JS</span>
                        </div>
                        <div className="ml-3">
                          <h4 className="font-medium text-gray-800 dark:text-gray-200 text-sm">Jennifer S.</h4>
                          <div className="flex items-center text-amber-500">
                            <svg fill="currentColor" className="w-3 h-3" viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"></path></svg>
                            <svg fill="currentColor" className="w-3 h-3" viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"></path></svg>
                            <svg fill="currentColor" className="w-3 h-3" viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"></path></svg>
                            <svg fill="currentColor" className="w-3 h-3" viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"></path></svg>
                            <svg fill="currentColor" className="w-3 h-3" viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"></path></svg>
                          </div>
                        </div>
                      </div>
                      <p className="text-gray-600 dark:text-gray-400 text-sm">
                        "Coach PK completely transformed my approach to fitness. I lost 25 pounds in 6 months and finally have the energy to keep up with my kids. His nutrition plan was realistic and the workouts were challenging but doable."
                      </p>
                    </div>

                    <div className="p-4 rounded-lg bg-gray-50 dark:bg-gray-800">
                      <div className="flex items-center mb-2">
                        <div className="w-8 h-8 rounded-full bg-secondary-500 flex items-center justify-center text-white">
                          <span className="text-xs font-bold">MT</span>
                        </div>
                        <div className="ml-3">
                          <h4 className="font-medium text-gray-800 dark:text-gray-200 text-sm">Michael T.</h4>
                          <div className="flex items-center text-amber-500">
                            <svg fill="currentColor" className="w-3 h-3" viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"></path></svg>
                            <svg fill="currentColor" className="w-3 h-3" viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"></path></svg>
                            <svg fill="currentColor" className="w-3 h-3" viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"></path></svg>
                            <svg fill="currentColor" className="w-3 h-3" viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"></path></svg>
                            <svg fill="currentColor" className="w-3 h-3" viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"></path></svg>
                          </div>
                        </div>
                      </div>
                      <p className="text-gray-600 dark:text-gray-400 text-sm">
                        "After years of trying different programs without results, Coach PK helped me gain 15 pounds of muscle in just 4 months. His attention to form and technique was crucial for my progress."
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 text-center">
                    <Button
                      variant="outline"
                      className="mb-2 w-full"
                      onClick={() => setShowTestimonialForm(true)}
                    >
                      Leave a testimonial
                    </Button>
                    <Button variant="link" className="text-primary-600" onClick={() => setShowAllReviews(true)}>
                      View all 124 reviews
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          }
        </Tabs>
</div>
      </main>

      <MobileNav />

      {/* Theme Settings Dialog */}
      <ThemeSettings open={themeSettingsOpen} onOpenChange={setThemeSettingsOpen} />

      {/* Fitness Goal Dialog */}
      <FitnessGoalDialog
        open={showGoalDialog}
        onOpenChange={setShowGoalDialog}
        goalWeight={goalWeight||String(target??"")}
        setGoalWeight={setGoalWeight}
        goalType={goalType}
        setGoalType={setGoalType}
      />

      {/* Testimonial Form Dialog */}
      <Dialog open={showTestimonialForm} onOpenChange={setShowTestimonialForm}>
        <DialogContent className="rt-dialog sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Share Your Experience</DialogTitle>
            <DialogDescription>
              Your testimonial will help others learn about Coach PK's coaching style and results.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="rating" className="text-right">
                Rating
              </Label>
              <div className="col-span-3">
                <div className="flex items-center">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      className={`text-2xl ${testimonialRating >= star ? 'text-amber-500' : 'text-gray-300'
                        }`}
                      onClick={() => setTestimonialRating(star)}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="testimonial" className="text-right">
                Your Experience
              </Label>
              <div className="col-span-3">
                <textarea
                  id="testimonial"
                  className="w-full min-h-[100px] px-3 py-2 text-sm rounded-md border border-gray-300 dark:border-gray-700 focus:outline-none focus:ring-2 focus:ring-primary-500"
                  placeholder="Share your experience with Coach PK..."
                  value={testimonialText}
                  onChange={(e) => setTestimonialText(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-4 items-center gap-4">
              <Label className="text-right">
                Photos
              </Label>
              <div className="col-span-3">
                <div className="flex flex-col space-y-2">
                  <p className="text-xs text-gray-500">Upload up to 3 pictures showing your transformation</p>

                  <div className="grid grid-cols-3 gap-2 mt-1">
                    {testimonialPhotos.map((photo, index) => (
                      <div key={index} className="relative aspect-square rounded-md overflow-hidden border border-gray-200 dark:border-gray-700">
                        <img
                          src={photo}
                          alt={`Photo ${index + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <button
                          className="absolute top-1 right-1 bg-gray-900/70 rounded-full p-1"
                          onClick={() => {
                            const newPhotos = [...testimonialPhotos];
                            newPhotos.splice(index, 1);
                            setTestimonialPhotos(newPhotos);
                          }}
                        >
                          <svg className="h-3 w-3 text-white" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>
                      </div>
                    ))}

                    {testimonialPhotos.length < 3 && (
                      <label className="cursor-pointer aspect-square rounded-md border-2 border-dashed border-gray-300 dark:border-gray-700 flex flex-col items-center justify-center hover:border-gray-400 dark:hover:border-gray-600">
                        <svg className="h-8 w-8 text-gray-400" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d="M12 5V19M5 12H19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <span className="text-xs text-gray-500 mt-1">Add photo</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file && testimonialPhotos.length < 3) {
                              const previewUrl = URL.createObjectURL(file);
                              setTestimonialPhotos([...testimonialPhotos, previewUrl]);
                            }
                          }}
                        />
                      </label>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowTestimonialForm(false);
                setTestimonialPhotos([]);
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                // This would be an API call in a real app to submit the testimonial
                const photoText = testimonialPhotos.length > 0 ?
                  ` with ${testimonialPhotos.length} transformation photos` : '';
                alert(`Thank you for your testimonial! Rating: ${testimonialRating}/5${photoText}`);
                setShowTestimonialForm(false);
                setTestimonialText("");
                setTestimonialRating(5);
                setTestimonialPhotos([]);
              }}
              disabled={testimonialText.trim().length < 10}
            >
              Submit Testimonial
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Profile Photo Preview Dialog */}
      <Dialog open={showProfilePhotoPreview} onOpenChange={setShowProfilePhotoPreview}>
        <DialogContent className="sm:max-w-[500px] p-0 overflow-hidden">
          <DialogHeader className="sr-only">
            <DialogTitle>Profile Photo</DialogTitle>
            <DialogDescription>View your profile photo</DialogDescription>
          </DialogHeader>
          {profilePhotoPreview && (
            <div className="relative">
              <img
                src={profilePhotoPreview}
                alt="Profile"
                className="w-full h-auto"
              />
              <div className="absolute bottom-3 right-3 w-24 h-24 border-2 border-white rounded-full overflow-hidden shadow-lg">
                <img
                  src={profilePhotoPreview}
                  alt="Profile thumbnail"
                  className="w-full h-full object-cover"
                />
              </div>
              <Button
                className="absolute top-2 right-2 h-8 w-8 p-0 rounded-full bg-black/50 hover:bg-black/70"
                variant="ghost"
                onClick={() => setShowProfilePhotoPreview(false)}
              >
                <svg className="h-4 w-4 text-white" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* All Reviews Dialog */}
      <Dialog open={showAllReviews} onOpenChange={setShowAllReviews}>
        <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>All Testimonials (124)</DialogTitle>
            <DialogDescription>
              What our clients say about Coach PK's training programs
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            {/* More testimonials */}
            <div className="p-4 rounded-lg bg-gray-50 dark:bg-gray-800">
              <div className="flex items-center mb-2">
                <div className="w-10 h-10 rounded-full bg-primary-500 flex items-center justify-center text-white">
                  <span className="text-xs font-bold">SJ</span>
                </div>
                <div className="ml-3">
                  <h4 className="font-medium text-gray-800 dark:text-gray-200 text-sm">Sarah J.</h4>
                  <div className="flex items-center text-amber-500">
                    {[...Array(5)].map((_, i) => (
                      <svg key={i} fill="currentColor" className="w-3 h-3" viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"></path></svg>
                    ))}
                  </div>
                </div>
                <div className="ml-auto text-xs text-gray-500">2 months ago</div>
              </div>
              <p className="text-gray-600 dark:text-gray-400 text-sm">
                "Coach PK completely transformed my approach to fitness. I lost 25 pounds in 6 months and finally have the energy to keep up with my kids. His nutrition plan was realistic and the workouts were challenging but doable."
              </p>
              <div className="mt-3 flex gap-2">
                <div className="w-16 h-16 rounded-md overflow-hidden">
                  <img src="/attached_assets/WhatsApp%20Image%202025-05-10%20at%2022.42.42.jpeg" alt="Before" className="w-full h-full object-cover" />
                </div>
                <div className="w-16 h-16 rounded-md overflow-hidden">
                  <img src="/attached_assets/WhatsApp%20Image%202025-05-11%20at%2016.52.46.jpeg" alt="After" className="w-full h-full object-cover" />
                </div>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-gray-50 dark:bg-gray-800">
              <div className="flex items-center mb-2">
                <div className="w-10 h-10 rounded-full bg-secondary-500 flex items-center justify-center text-white">
                  <span className="text-xs font-bold">MT</span>
                </div>
                <div className="ml-3">
                  <h4 className="font-medium text-gray-800 dark:text-gray-200 text-sm">Michael T.</h4>
                  <div className="flex items-center text-amber-500">
                    {[...Array(5)].map((_, i) => (
                      <svg key={i} fill="currentColor" className="w-3 h-3" viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"></path></svg>
                    ))}
                  </div>
                </div>
                <div className="ml-auto text-xs text-gray-500">3 months ago</div>
              </div>
              <p className="text-gray-600 dark:text-gray-400 text-sm">
                "After years of trying different programs without results, Coach PK helped me gain 15 pounds of muscle in just 4 months. His attention to form and technique was crucial for my progress."
              </p>
              <div className="mt-3 flex gap-2">
                <div className="w-16 h-16 rounded-md overflow-hidden">
                  <img src="/attached_assets/WhatsApp%20Image%202025-05-11%20at%2017.01.47.jpeg" alt="Before" className="w-full h-full object-cover" />
                </div>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-gray-50 dark:bg-gray-800">
              <div className="flex items-center mb-2">
                <div className="w-10 h-10 rounded-full bg-amber-500 flex items-center justify-center text-white">
                  <span className="text-xs font-bold">RK</span>
                </div>
                <div className="ml-3">
                  <h4 className="font-medium text-gray-800 dark:text-gray-200 text-sm">Rohit K.</h4>
                  <div className="flex items-center text-amber-500">
                    {[...Array(4)].map((_, i) => (
                      <svg key={i} fill="currentColor" className="w-3 h-3" viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"></path></svg>
                    ))}
                    <svg fill="currentColor" className="w-3 h-3 text-gray-300" viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"></path></svg>
                  </div>
                </div>
                <div className="ml-auto text-xs text-gray-500">5 months ago</div>
              </div>
              <p className="text-gray-600 dark:text-gray-400 text-sm">
                "The personalized workout plans and nutrition guidance were exactly what I needed. Coach PK is very responsive and adjusts the program based on my progress and feedback. Highly recommend for busy professionals!"
              </p>
            </div>

            <div className="p-4 rounded-lg bg-gray-50 dark:bg-gray-800">
              <div className="flex items-center mb-2">
                <div className="w-10 h-10 rounded-full bg-green-500 flex items-center justify-center text-white">
                  <span className="text-xs font-bold">JD</span>
                </div>
                <div className="ml-3">
                  <h4 className="font-medium text-gray-800 dark:text-gray-200 text-sm">Jennifer D.</h4>
                  <div className="flex items-center text-amber-500">
                    {[...Array(5)].map((_, i) => (
                      <svg key={i} fill="currentColor" className="w-3 h-3" viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"></path></svg>
                    ))}
                  </div>
                </div>
                <div className="ml-auto text-xs text-gray-500">1 month ago</div>
              </div>
              <p className="text-gray-600 dark:text-gray-400 text-sm">
                "Coach PK's approach to nutrition was eye-opening. No restrictive diets, just practical advice that I could actually follow. The weekly check-ins kept me accountable and the results speak for themselves."
              </p>
              <div className="mt-3 flex gap-2">
                <div className="w-16 h-16 rounded-md overflow-hidden">
                  <img src="/attached_assets/WhatsApp%20Image%202025-05-11%20at%2020.58.26.jpeg" alt="Progress" className="w-full h-full object-cover" />
                </div>
                <div className="w-16 h-16 rounded-md overflow-hidden">
                  <img src="/attached_assets/WhatsApp%20Image%202025-05-11%20at%2016.48.36.jpeg" alt="Progress" className="w-full h-full object-cover" />
                </div>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowAllReviews(false)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface SettingsLinkProps {
  icon: React.ReactNode;
  label: string;
}

function SettingsLink({ icon, label }: SettingsLinkProps) {
  return (
    <div className="p-4 flex items-center justify-between cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50">
      <div className="flex items-center">
        <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-500 dark:text-gray-400">
          {icon}
        </div>
        <span className="ml-3 font-medium text-gray-700 dark:text-gray-300">{label}</span>
      </div>
      <svg className="h-5 w-5 text-gray-400 dark:text-gray-500" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M9 18L15 12L9 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

// Add fitness goal dialog at the end of the component
export function FitnessGoalDialog({ open, onOpenChange, goalWeight, setGoalWeight, goalType, setGoalType }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goalWeight: string;
  setGoalWeight: (weight: string) => void;
  goalType: GoalType;
  setGoalType: (type: GoalType) => void;
}) {
  const { toast } = useToast();
  // Create local state to track changes before saving
  const [localGoalWeight, setLocalGoalWeight] = useState(goalWeight);
  const [localGoalType, setLocalGoalType] = useState(goalType);

  // Update local state when props change (when dialog opens)
  useEffect(() => {
    if (open) {
      setLocalGoalWeight(goalWeight);
      setLocalGoalType(goalType);
    }
  }, [open, goalWeight, goalType]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rt-dialog sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Update Fitness Goal</DialogTitle>
          <DialogDescription>
            Preview a target for this session. Your saved coaching plan stays unchanged.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="goalWeight" className="text-right">
              Goal Weight
            </Label>
            <div className="col-span-3 flex items-center">
              <Input
                id="goalWeight"
                type="number"
                value={localGoalWeight}
                onChange={(e) => setLocalGoalWeight(e.target.value)}
                className="flex-1"
                placeholder="Enter target weight"
              />
              <span className="ml-2 text-sm text-gray-500">kg</span>
            </div>
          </div>

          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="goalType" className="text-right">
              Goal Type
            </Label>
            <div className="col-span-3">
              <div className="flex flex-col space-y-2">
                <label className="flex items-center space-x-2">
                  <input
                    type="radio"
                    checked={localGoalType === "weight-loss"}
                    onChange={() => setLocalGoalType("weight-loss")}
                    className="h-4 w-4 text-indigo-600"
                  />
                  <span>Weight Loss</span>
                </label>

                <label className="flex items-center space-x-2">
                  <input
                    type="radio"
                    checked={localGoalType === "muscle-gain"}
                    onChange={() => setLocalGoalType("muscle-gain")}
                    className="h-4 w-4 text-indigo-600"
                  />
                  <span>Muscle Gain</span>
                </label>

                <label className="flex items-center space-x-2">
                  <input
                    type="radio"
                    checked={localGoalType === "maintenance"}
                    onChange={() => setLocalGoalType("maintenance")}
                    className="h-4 w-4 text-indigo-600"
                  />
                  <span>Maintenance</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button disabled={!(Number(localGoalWeight)>0)||!Number.isFinite(Number(localGoalWeight))}
            onClick={() => {
              // Update the parent state with local values
              setGoalWeight(localGoalWeight);
              setGoalType(localGoalType);

              // Show success message
              toast({
                title: "Goal preview updated for this session",
                description: `Target: ${localGoalWeight}kg, Type: ${localGoalType === "weight-loss" ? "Weight Loss" : localGoalType === "muscle-gain" ? "Muscle Gain" : "Maintenance"}`,
              });

              // Close the dialog
              onOpenChange(false);
            }}
          >
            Preview goal
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
