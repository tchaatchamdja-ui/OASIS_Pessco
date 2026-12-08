package int_.uemoa.ursac.oasis.securite;

import com.fasterxml.jackson.databind.JsonNode;
import int_.uemoa.ursac.oasis.magasin.Magasin;
import java.util.List;
import org.springframework.stereotype.Component;

/**
 * L'instance sous laquelle une requête travaille — la règle de {@code src/instances.js}.
 *
 * <p>Java servait la liste des comptes d'un module sans la filtrer : un ADMIN y voyait
 * les comptes de toutes les AAC, quand Node ne lui montre que ceux de la sienne.
 * Relevé le 8 décembre 2026 en jouant la suite droits à travers la passerelle.
 *
 * <p>Trois lectures, et rien de plus :
 * <ul>
 *   <li>l'instance installée ici : {@code instance.etat} du paramétrage, la surcharge
 *       du répertoire de données recouvrant le fichier livré, comme côté Node ;</li>
 *   <li>l'instance courante d'un compte : celle qu'un super-administrateur régional a
 *       prise en barre supérieure (à défaut l'instance installée ; vide, la vue
 *       régionale), celle de son propre compte pour tout autre ;</li>
 *   <li>le filtre : un enregistrement appartient à l'instance qu'il porte, ou à
 *       l'instance installée s'il n'en porte aucune.</li>
 * </ul>
 */
@Component
public class Instances {

  private final Magasin magasin;

  public Instances(Magasin magasin) {
    this.magasin = magasin;
  }

  /** L'instance installée ici. */
  public String locale() {
    JsonNode surcharge = magasin.lire("configuration");
    String etat = surcharge == null ? "" : surcharge.path("instance").path("etat").asText("").trim();
    if (!etat.isEmpty()) {
      return etat;
    }
    JsonNode livree = magasin.lire("../config/oasis.config");
    return livree == null ? "" : livree.path("instance").path("etat").asText("").trim();
  }

  /** Le super-administrateur régional — le seul qui choisisse son instance. */
  static boolean estRegional(Utilisateur u) {
    return "SUPERADMIN".equals(u.role()) && !"nationale".equals(u.portee());
  }

  /** L'instance sous laquelle ce compte travaille. */
  public String courante(Utilisateur u) {
    if (estRegional(u)) {
      JsonNode choix = magasin.objet("instances").path("choix");
      if (!choix.has(u.identifiant())) {
        return locale();
      }
      // Node : `String(choix[username] || '')` — un choix nul est la vue régionale.
      JsonNode v = choix.path(u.identifiant());
      return v.isTextual() ? v.asText() : "";
    }
    return u.instance().isEmpty() ? locale() : u.instance();
  }

  /** Les comptes de l'instance retenue ; tous si elle est vide (vue régionale). */
  public List<Utilisateur> filtrer(List<Utilisateur> comptes, String retenue) {
    if (retenue == null || retenue.isEmpty()) {
      return comptes;
    }
    String ici = locale();
    return comptes.stream()
        .filter(c -> (c.instance().isEmpty() ? ici : c.instance()).equals(retenue))
        .toList();
  }
}
