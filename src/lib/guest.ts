import { RENDER_URL as routes } from "../common/Urls";

export const guestPages = [
  { key:"home", label:"Home", path:routes.STUDENT_DASHBOARD },
  { key:"diet", label:"Diet", path:routes.STUDENT_MEAL_TRACKING },
  { key:"workout", label:"Workout", path:routes.STUDENT_WORKOUT },
  { key:"nutriswap", label:"NutriSwap", path:routes.STUDENT_NUTRI_SWAP },
];

export const visiblePages = (features:string[]) =>
  guestPages.filter(page => features.includes(page.key));
