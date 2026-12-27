# de_supelec

Un Counter-Strike-like multijoueur qui tourne dans le navigateur, sur la map **de_supelec** (map CS 1.6, BSP v30, 2013).
On crée une partie, on envoie le lien (ou le code à 5 caractères) et les autres rejoignent. Il n'y a rien à installer.

## Jouer

1. Ouvrir le site, choisir un pseudo, **Créer une partie**.
2. Copier le lien d'invitation (`/?r=CODE`) et l'envoyer. Les autres peuvent aussi saisir le code.
3. Choisir une équipe. La partie démarre dès qu'il y a au moins un joueur de chaque côté (avant, c'est l'échauffement : réapparition et 16 000 $).

| Touche | Action |
|---|---|
| ZQSD / WASD | se déplacer (les touches physiques sont reconnues, quelle que soit la disposition du clavier) |
| Espace / Ctrl ou C / Maj | sauter / s'accroupir / marcher (silencieux) |
| Clic gauche / clic droit | tirer / lunette AWP, silencieux USP et M4A1, mode rafale du Glock, coup puissant au couteau |
| R / G / E | recharger / lâcher l'arme / désamorcer |
| 1-5, molette, A/Q | changer d'arme, arme précédente |
| B / M / Tab | acheter / équipe / scores |
| Y / U | chat général / équipe |
| Flèches | viser au clavier (utile si la souris ne peut pas être capturée) |

### Sur téléphone ou tablette

Le même lien marche sur mobile : les commandes tactiles s'affichent toutes seules (`?touch=1` ou `?touch=0` pour forcer). Le jeu se joue à l'horizontale.

| Geste | Action |
|---|---|
| Pouce gauche | se déplacer : pousser un peu pour marcher sans bruit, à fond pour courir |
| Pouce droit | viser en glissant, y compris depuis les boutons de tir, saut, etc. |
| **AUTO** | tir automatique : tire dès que le viseur est sur un ennemi visible (activé par défaut, un appui le coupe) |
| Boutons | tirer, sauter, s'accroupir (reste enclenché), recharger, lunette / silencieux / rafale, lâcher l'arme |
| Barre du bas | toucher une arme pour la prendre |
| **Poser** / **Désamorcer** / panier | apparaissent quand ils servent ; maintenir pour poser ou désamorcer |

- Le tir automatique a un temps de réaction de 0,13 s, tire par rafales de loin, et ne tire ni sur un allié, ni à travers un mur. L'AWP attend la lunette et l'arrêt.
- L'aide à la visée ralentit la vue près d'un ennemi visible et la rapproche doucement de lui, seulement quand un doigt est posé. Les deux se coupent dans le menu.
- Android passe en plein écran horizontal. L'iPhone ne le permet pas à une page web : Partager → « Sur l'écran d'accueil » pour jouer en plein écran.
- La résolution baisse d'elle-même si le téléphone ne suit pas.

Règles reprises de CS 1.6 : freeze time, achat en zone de spawn, économie (800 $ au départ, 300 $ par frag, bonus de défaite progressif), bombe C4 (pose en 3 s sur les sites A/B, explosion à 40 s, désamorçage en 10 s, 5 s avec le kit), vitres cassables, armes ramassables, pas de tir allié. Le match se gagne en 16 manches.

## Lancer en local

```bash
npm install
npm start          # http://localhost:3000
npm test           # moteur, règles, réseau de bout en bout
```

Node ≥ 20. Le port se règle avec `PORT`. En production, mettre `NODE_ENV=production` (cache des fichiers en mémoire).

## Architecture

- `shared/` est exécuté à l'identique par le serveur et par le navigateur :
  - `bsp.js` : parseur BSP v30 GoldSrc (entités, hulls, lightmaps, avec correction des écarts d'un luxel du compilateur).
  - `collision.js` : traces dans les clip hulls (portage de `SV_RecursiveHullCheck`), brush entities, échelles, sites de bombe.
  - `pmove.js` : mouvement joueur porté de `pm_shared` (HL/CS 1.6) : friction, air-strafe, marches, accroupi, échelles, stamina du saut.
  - `touch-assist.js` : aides tactiles (manche virtuel, tir automatique, aide à la visée), utilisées par le client seul ; le serveur ne fait pas de différence entre les joueurs.
  - `sim.js` : simulation par commande (mouvement et armes) avec la dispersion, le recul (`KickBack`) et la précision de CS 1.6, sur un aléa partagé.
- `server/` : serveur autoritaire à 64 ticks/s, salles par code, snapshots à 32 Hz, **lag compensation** (rembobinage jusqu'à 400 ms), anti speed-hack (crédit de commandes), règles de manche, bombe et économie.
- `client/` : `touch.js` pour les commandes tactiles, three.js, prédiction côté client avec réconciliation, interpolation des autres joueurs (100 ms), lightmaps d'origine de la map, matériaux photo (normal et roughness maps), bloom, tone mapping ACES, MSAA, personnages animés, sons réels (enregistrements CC0) et synthétisés (WebAudio).

## Crédits et licences

- Map **de_supelec** : map CS 1.6 de 2013, fournie par le propriétaire du dépôt. Les textures WAD d'origine (dont `supelec.wad`) ne sont pas disponibles : les panneaux (Cafet', RU, logo…) sont redessinés en procédural.
- Matériaux du campus (`client/render/campus.js` : sol en pierre, plafond à lames, panneaux de couleur, bois, sols) et fresque du hall : redessinés en procédural, avec le « Lipdub Supélec 2010 » et le clip « Computer Camp Love » de Datarock comme références visuelles. Aucune image de ces vidéos n’est utilisée.
- Textures photo, **CC0 1.0** :
  - [ambientCG](https://ambientcg.com) : PaintedPlaster017, Tiles043, OfficeCeiling005, WoodFloor051, Concrete034, Metal032 ;
  - [Poly Haven](https://polyhaven.com) : brick_wall_001, corrugated_iron, metal_plate, plywood, dirty_carpet, et le ciel `kloofendal_48d_partly_cloudy_puresky`.
- Personnage : « Animated Base Character » de [Quaternius](https://quaternius.com), via [poly.pizza](https://poly.pizza/m/cwYvO5UauX), **CC-BY 3.0** (attribution : Quaternius). Il est recoloré par équipe et équipé d'un gilet et d'un casque.
- Armes : modèles de [Quaternius](https://quaternius.com) via poly.pizza, **CC0 1.0** (fusils d'assaut, fusil de précision, mitraillette, pistolets, couteau).
- Sons, **CC0 1.0**, tous sur [OpenGameArt](https://opengameart.org) : coups de feu de « The Free Firearm Sound Library » (bart), recharges (SpringySpringo, zer0_sol, BMacZero), pas (qubodup, « Fantozzi's Footsteps »), verre (TinyWorlds), explosion (TinyWorlds), couteau (remaxim). Les autres sons sont synthétisés.
- [three.js](https://threejs.org) (MIT), [ws](https://github.com/websockets/ws) (MIT).
- Le logo Supélec, redessiné, appartient à son propriétaire (aujourd’hui CentraleSupélec) ; il sert seulement de décor.
- Counter-Strike est une marque de Valve. Ce projet n'est pas affilié à Valve et n'utilise aucun de ses assets.
