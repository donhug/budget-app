import { LuPiggyBank, LuSprout } from "react-icons/lu";
import { formatBalance } from "../../utils/format";
import styles from "./SavingsSummary.module.css";

/**
 * En-tête de la page Épargne : total épargné et intérêts estimés sur un an.
 * Ne calcule rien : reçoit les totaux déjà calculés par la page.
 *
 * @param {object} props
 * @param {boolean} props.hasAccounts - true si au moins un compte existe
 * @param {number} props.totalBalance - total des soldes (getTotalAccountsBalance)
 * @param {number} props.totalInterest - intérêts estimés sur un an (getTotalInterestAccounts)
 */
function SavingsSummary({ hasAccounts, totalBalance, totalInterest }) {
  return (
    <section className={styles.card}>
      <h3 className={styles.eyebrow}>Mon épargne</h3>
      {!hasAccounts ? (
        <p className={styles.empty}>
          <LuPiggyBank className={styles.emptyIcon} aria-hidden="true" />
          Vous n'avez pas encore créé de compte.
        </p>
      ) : (
        <>
          <p className={styles.total}>
            <span className={styles.totalLabel}>Total épargné</span>
            <span className={styles.totalValue}>
              {formatBalance(totalBalance)}
            </span>
          </p>
          {totalInterest !== 0 && (
            <p className={styles.chip}>
              <LuSprout aria-hidden="true" />≈ +{formatBalance(totalInterest)}{" "}
              d'intérêts estimés sur un an
            </p>
          )}
        </>
      )}
    </section>
  );
}
export default SavingsSummary;
