package int_.uemoa.ursac.oasis.droits;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.ObjectMapper;
import int_.uemoa.ursac.oasis.securite.Utilisateur;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/**
 * « Accès aux modules » : une seule règle, celle d'{@code ouvertA} côté Node.
 *
 * <p>Les comptes d'amorçage n'ont pas de liste de modules. Jusqu'au 8 décembre 2026,
 * les routes de lecture (/me, /my-access, la liste des comptes, les évaluateurs) la
 * lisaient comme « aucun module », quand {@code accesAuModule} — et l'accueil du
 * portail — la lisaient comme « tous ». Mesuré côté Node sur une installation neuve
 * (suite droits, « installation neuve ») ; Java portait les mêmes lectures.
 */
class AccesAuModuleTest {

  private static final ObjectMapper JSON = new ObjectMapper();

  private static Utilisateur compte(String json) throws Exception {
    return new Utilisateur(JSON.readTree(json));
  }

  @Test
  @DisplayName("une liste jamais renseignée ouvre tous les modules")
  void sansListe() throws Exception {
    assertTrue(MoteurDeDroits.ouvertA(compte("{\"username\":\"a\",\"role\":\"ADMIN\"}"), "PLAN"));
  }

  @Test
  @DisplayName("une liste vide n'en ouvre aucun")
  void listeVide() throws Exception {
    assertFalse(MoteurDeDroits.ouvertA(compte("{\"username\":\"a\",\"role\":\"AAC\",\"modules\":[]}"), "PLAN"));
  }

  @Test
  @DisplayName("une liste ouvre ce qu'elle porte, et rien d'autre")
  void liste() throws Exception {
    Utilisateur u = compte("{\"username\":\"a\",\"role\":\"AAC\",\"modules\":[\"SURV\"]}");
    assertTrue(MoteurDeDroits.ouvertA(u, "SURV"));
    assertFalse(MoteurDeDroits.ouvertA(u, "PLAN"));
  }

  @Test
  @DisplayName("le super-administrateur a toujours accès, quelle que soit sa liste")
  void superAdministrateur() throws Exception {
    assertTrue(MoteurDeDroits.ouvertA(compte("{\"username\":\"s\",\"role\":\"SUPERADMIN\",\"modules\":[\"SURV\"]}"), "PLAN"));
  }
}
