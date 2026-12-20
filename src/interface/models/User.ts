export interface IMainBodyAttributes {
  height: number;
  weight: number;
  target_weight?: number;
}

//interface used for storing profile details on user onboarding to fitwithpk 
export interface IUserOnBoardAttributes {
  /** Fictional test data, read only in local preview. */
  previewRisk?: { sbp: string; prior: string; treated: string; smoking: string; diabetes: string };
  dob?: string;          // date of birth ("yyyy-MM-dd"); replaces the old free-typed age
  age?: number;          // legacy — still read as a fallback for clients who haven't re-saved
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
  uploadFileNames?: string,
  fitnessGoals?: string;
  biggestChallenge?: string;
  challengingHabits?: string;
  pastDietExperience?: string;
  pastCoachExperience?: string;
  motivation?: string;
}


export interface ICoachingPlan {
  IdPlan?: number;
  IdUser?: number;
  PlanName?: string;
  Price?: number;
  PaidAmount?: number;
  StartDate?: string;
  EndDate?: string;
  CreatedAt?: string;
}

export interface IprofileInfo extends ICoachingPlan {
  Address?: string;
  Profession?: string;
  DateOfBirth?: string;
  MainBodyAttributes?: IMainBodyAttributes;
  OnBoardUserAttributes?: IUserOnBoardAttributes;
}

export interface IUser extends IprofileInfo {
  IdUser?: number;
  FirstName?: string;
  LastName?: string;
  EmailID?: string;
  Password?: string;
  Mobile?: string;
  IsUser?: number;
  IsAdmin?: number;
  IsSuperAdmin?: number;
  DeleteStatus?: 0 | 1;
  LoginType?: string;
  ApproveStatus: "Y" | "N";
  ActiveStatus?: number;
  PlanDescription?: string;
  BillingCycle?: string;
  PushNotificationsEnabled?: "Y" | "N";
}


export interface SuperAdminResponse {
  IsSuperAdmin: number;
}


