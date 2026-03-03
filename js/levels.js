/**
 * Level definitions for the 3D Tank Battle game.
 *
 * Map legend:
 *   '#' = wall
 *   ' ' = open space
 *   'P' = player start (treated as open space after parsing)
 *   'E' = enemy/bot start (treated as open space after parsing)
 */

const CELL_SIZE   = 5;   // world units per grid cell
const WALL_HEIGHT = 3.5;
const WALL_COLOR  = 0x607d8b;

const LEVELS = [
    // ─── Level 1 ────────────────────────────────────────────────
    {
        id: 1,
        name: "Level 1: Open Field",
        description: "Learn the ropes – 2 enemy tanks patrol an open map.",
        botCount: 2,
        botSpeed: 4.5,
        botFireInterval: 2.5,   // seconds between bot shots
        playerHealth: 100,
        map: [
            "###############",
            "#P            #",
            "#             #",
            "#    ###      #",
            "#    #        #",
            "#             #",
            "#      #      #",
            "#      #      #",
            "#             #",
            "#        #    #",
            "#        ###  #",
            "#             #",
            "#             #",
            "#           E #",
            "###############"
        ],
        botSpawns: [
            { row: 13, col: 12 },
            { row:  2, col: 12 }
        ],
        playerStart: { row: 1, col: 1 }
    },

    // ─── Level 2 ────────────────────────────────────────────────
    {
        id: 2,
        name: "Level 2: The Maze",
        description: "Navigate a maze – 3 smarter, faster enemy tanks.",
        botCount: 3,
        botSpeed: 5.5,
        botFireInterval: 2.0,
        playerHealth: 100,
        map: [
            "###############",
            "#P    #       #",
            "# ### # ##### #",
            "# #   #   #   #",
            "# # ### # # ###",
            "#   #   # #   #",
            "### # ### ### #",
            "#   #   #   # #",
            "# ##### # # # #",
            "#   #   # # # #",
            "### # ### # # #",
            "#   #     #   #",
            "# ####### ### #",
            "#         E   #",
            "###############"
        ],
        botSpawns: [
            { row: 13, col: 10 },
            { row:  6, col: 12 },
            { row:  2, col: 12 }
        ],
        playerStart: { row: 1, col: 1 }
    },

    // ─── Level 3 ────────────────────────────────────────────────
    {
        id: 3,
        name: "Level 3: Final Assault",
        description: "5 elite tanks – survive to claim victory!",
        botCount: 5,
        botSpeed: 6.5,
        botFireInterval: 1.5,
        playerHealth: 120,
        map: [
            "#################",
            "#P   #     #   ##",
            "# ## # ### # ## #",
            "# #  #   # #    #",
            "# # ### ### ## ##",
            "#   #   #   #   #",
            "### # # # # # ###",
            "#   # # # # #   #",
            "# ### # # ### # #",
            "#   # #   #   # #",
            "### ### # ##### #",
            "#   #   #   #   #",
            "# ####### # # ###",
            "#         #     #",
            "# ######### ### #",
            "#           E   #",
            "#################"
        ],
        botSpawns: [
            { row: 15, col: 12 },
            { row: 15, col:  2 },
            { row:  8, col:  8 },
            { row:  2, col: 14 },
            { row: 12, col: 14 }
        ],
        playerStart: { row: 1, col: 1 }
    }
];
