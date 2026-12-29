/* Address of the online lobby (wss://...). Leave it empty and the game shows online play as coming soon. */
(typeof window !== 'undefined' ? window : globalThis).FT = (typeof window !== 'undefined' ? window : globalThis).FT || {};
FT.ONLINE = 'wss://full-tree-lobby.full-tree.workers.dev/lobby';
