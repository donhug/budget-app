import style from "./MobileNav.module.css";
import { NavLink } from "react-router";
import { NAV_LINKS } from "../../constants/navLinks";
import { LuX } from "react-icons/lu";

function MobileNav({ onClose }) {
  return (
    <div className={style.overlay} onClick={onClose}>
      <nav className={style.sheet} onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className={style.closeBtn}
          onClick={onClose}
          aria-label="Fermer le menu"
        >
          <LuX />
        </button>
        {NAV_LINKS.map((link) => (
          <NavLink
            key={link.label}
            to={link.to}
            end={link.end}
            className={({ isActive }) =>
              `${style.link} ${isActive ? style.active : ""}`
            }
            onClick={onClose}
          >
            <link.icon className={style.icon} aria-hidden="true" />
            {link.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
export default MobileNav;
