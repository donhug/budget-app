import {
  LuLayoutDashboard,
  LuRepeat,
  LuWallet,
  LuHistory,
  LuPiggyBank,
  LuCircleUser,
} from "react-icons/lu";

// icon : composant d'icône décoratif (Lucide), affiché devant le libellé
export const NAV_LINKS = [
  { label: "Dashboard", to: "/dashboard", icon: LuLayoutDashboard },
  { label: "Modifications", to: "/rules-changes", icon: LuRepeat },
  { label: "En cours", to: "/month", end: true, icon: LuWallet },
  { label: "Historique", to: "/calendar", isHistory: true, icon: LuHistory },
  { label: "Épargne", to: "/savings", icon: LuPiggyBank },
  { label: "Compte", to: "/account", icon: LuCircleUser },
];
