package int_.uemoa.ursac.oasis.securite;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import int_.uemoa.ursac.oasis.magasin.Magasin;
import jakarta.servlet.http.Cookie;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.function.Consumer;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockHttpServletRequest;

/**
 * Une session ouverte suit l'état du compte — côté Java comme côté Node.
 *
 * <p>Le 7 décembre 2026, le socle Node a cessé de servir une session dont le compte
 * est bloqué ou dont le mot de passe temporaire a expiré, et ne laisse plus à un
 * compte qui doit changer son mot de passe que de quoi le changer (BPMN S2). Java
 * reconnaît les mêmes jetons et ne regardait que l'activité : un administrateur
 * bloqué lisait encore la gestion des droits par une session ouverte avant.
 *
 * <p>Les contrôles portent sur un vrai {@link Magasin} lisant un répertoire de
 * données jetable, et sur le refus que le contrôleur renvoie : celui de Node, au
 * code et au motif près.
 */
class EtatDuCompteTest {

  private static final ObjectMapper JSON = new ObjectMapper();
  private static final String JETON = "jeton-essai";
  private static final String COMPTE = "admin@anac.bj";

  @TempDir
  Path racine;

  /** Un répertoire de données avec un compte, sa session, et le paramétrage. */
  private Sessions sessions(Consumer<ObjectNode> etat) throws Exception {
    Path donnees = Files.createDirectories(racine.resolve("data"));
    Path config = Files.createDirectories(racine.resolve("config"));
    ArrayNode comptes = JSON.createArrayNode();
    ObjectNode u = comptes.addObject();
    u.put("username", COMPTE);
    u.put("role", "ADMIN");
    u.put("active", true);
    etat.accept(u);
    Files.writeString(donnees.resolve("users.json"), JSON.writeValueAsString(comptes));
    ObjectNode table = JSON.createObjectNode();
    ObjectNode s = table.putObject(JETON);
    s.put("username", COMPTE);
    s.put("lastActivity", System.currentTimeMillis());
    Files.writeString(donnees.resolve("sessions.json"), JSON.writeValueAsString(table));
    Files.writeString(config.resolve("oasis.config.json"), "{\"security\":{\"sessionTimeoutMinutes\":30}}");
    return new Sessions(new Magasin(donnees.toString(), ""));
  }

  private static MockHttpServletRequest requete() {
    MockHttpServletRequest r = new MockHttpServletRequest("GET", "/api/m/droits/context");
    r.setCookies(new Cookie("oasis_session", JETON));
    return r;
  }

  @Test
  @DisplayName("témoin : un compte ordinaire est reconnu")
  void compteOrdinaire() throws Exception {
    Sessions s = sessions(u -> { });
    assertTrue(s.utilisateurDe(requete()).isPresent());
    assertEquals(null, s.refusDe(requete()));
  }

  @Test
  @DisplayName("un compte bloqué n'est plus servi : 401 locked, comme Node")
  void compteBloque() throws Exception {
    Sessions s = sessions(u -> u.put("locked", true));
    assertTrue(s.utilisateurDe(requete()).isEmpty(), "la session d'un compte bloqué est encore servie");
    assertEquals(new Sessions.Refus(401, "locked"), s.refusDe(requete()));
  }

  @Test
  @DisplayName("un mot de passe temporaire expiré n'est plus servi : 401 temp_expired")
  void temporaireExpire() throws Exception {
    Sessions s = sessions(u -> {
      u.put("mustChange", true);
      u.put("tempExpiresAt", Instant.now().minusSeconds(3600).toString());
    });
    assertTrue(s.utilisateurDe(requete()).isEmpty());
    assertEquals(new Sessions.Refus(401, "temp_expired"), s.refusDe(requete()));
  }

  @Test
  @DisplayName("un mot de passe à changer ne lit rien ici : 403 mot_de_passe_a_changer")
  void motDePasseAChanger() throws Exception {
    // Aucune des routes servies par Java n'est l'une des trois que Node laisse à
    // ce compte (/api/me, le changement, la déconnexion).
    Sessions s = sessions(u -> {
      u.put("mustChange", true);
      u.put("tempExpiresAt", Instant.now().plusSeconds(3600).toString());
    });
    assertTrue(s.utilisateurDe(requete()).isEmpty());
    assertEquals(new Sessions.Refus(403, "mot_de_passe_a_changer"), s.refusDe(requete()));
  }

  @Test
  @DisplayName("un compte désactivé reste refusé comme avant : 401 unauthenticated")
  void compteInactif() throws Exception {
    Sessions s = sessions(u -> u.put("active", false));
    assertTrue(s.utilisateurDe(requete()).isEmpty());
    assertEquals(new Sessions.Refus(401, "unauthenticated"), s.refusDe(requete()));
  }
}
