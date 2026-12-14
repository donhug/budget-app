/**
 * Calcule l'écart entre deux montants déjà calculés, pour l'affichage
 * (ex. la variation du mois : solde du mois moins report du mois précédent).
 * Renvoie null si l'un des deux montants est inconnu, pour ne rien afficher.
 *
 * @param {number|null} current - Montant actuel (ex. le solde du mois).
 * @param {number|null} reference - Montant de référence (ex. le report).
 * @returns {number|null} L'écart (positif, négatif ou 0), ou null.
 * @example
 * getDelta(4752.4, 1200); // 3552.4
 * getDelta(4512, 4752.4); // -240.4
 * getDelta(1000, null); // null
 */
export function getDelta(current, reference) {
  if (current === null || reference === null) {
    return null;
  }
  return current - reference;
}
