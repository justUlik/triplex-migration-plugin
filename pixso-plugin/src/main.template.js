const MIGRATION_MAP = __MIGRATION_MAP__;
const COMPONENT_REGISTRY = __COMPONENT_REGISTRY__;

const PLUGIN_WIDTH = 420;
const PLUGIN_HEIGHT = 560;
const SUGGESTION_GAP = 48;

pixso.showUI(__html__, {
  title: "Triplex Migration Assistant",
  width: PLUGIN_WIDTH,
  height: PLUGIN_HEIGHT,
  themeColors: true,
  enableResize: true,
  minWidth: 360,
  minHeight: 420
});

pixso.ui.onmessage = async (message) => {
  if (!message || !message.type) {
    return;
  }

  if (message.type === "refresh-selection") {
    await sendSelectionState();
    return;
  }

  if (message.type === "migrate-selected") {
    await createMigrationSuggestion(message.candidateName);
  }

  if (message.type === "close") {
    pixso.closePlugin();
  }
};

pixso.on("selectionchange", () => {
  sendSelectionState().catch((error) => {
    postError(error);
  });
});

sendSelectionState().catch((error) => {
  postError(error);
});

async function sendSelectionState() {
  const selection = pixso.currentPage.selection || [];

  if (selection.length !== 1) {
    pixso.ui.postMessage({
      type: "selection-state",
      status: "invalid-selection",
      migrationMap: MIGRATION_MAP,
      registrySummary: buildRegistrySummary(),
      oldNames: Object.keys(MIGRATION_MAP),
      message: "Выдели ровно один legacy-компонент или фрейм."
    });
    return;
  }

  const selectedNode = selection[0];
  const selectedNames = getNodeNameCandidates(selectedNode);
  const matchedOldName = matchOldComponentName(selectedNames);
  const candidates = matchedOldName ? getMigrationCandidates(matchedOldName) : [];

  pixso.ui.postMessage({
    type: "selection-state",
    status: matchedOldName ? "ready" : "no-match",
    migrationMap: MIGRATION_MAP,
    registrySummary: buildRegistrySummary(),
    selectedNode: serializeNode(selectedNode),
    selectedNames,
    matchedOldName,
    oldNames: Object.keys(MIGRATION_MAP),
    candidates: candidates.map(serializeCandidate),
    message: matchedOldName
      ? "Выбери компонент новой дизайн-системы."
      : "Для выделенного слоя не найдено соответствие в migration map."
  });
}

async function createMigrationSuggestion(candidateName) {
  try {
    const selection = pixso.currentPage.selection || [];
    if (selection.length !== 1) {
      throw new Error("Выдели ровно один legacy-компонент перед миграцией.");
    }

    if (!candidateName) {
      throw new Error("Выбери компонент новой дизайн-системы.");
    }

    const oldNode = selection[0];
    const componentNode = await resolveNewComponent(candidateName);

    if (!componentNode || typeof componentNode.createInstance !== "function") {
      throw new Error(`Не удалось создать инстанс для "${candidateName}".`);
    }

    const instance = componentNode.createInstance();
    instance.name = `${candidateName} / migrated suggestion`;

    const wrapper = createSuggestionFrame(oldNode, instance, candidateName);
    const transferResult = await transferTextContent(oldNode, instance);

    pixso.currentPage.selection = [wrapper];
    if (pixso.viewport && typeof pixso.viewport.scrollAndZoomIntoView === "function") {
      pixso.viewport.scrollAndZoomIntoView([wrapper]);
    }

    const message = transferResult.total > 0
      ? `Поставила "${candidateName}" рядом. Перенесено текстов: ${transferResult.applied}/${transferResult.total}.`
      : `Поставила "${candidateName}" рядом. В старом компоненте текстовые слои не найдены.`;

    pixso.notify(message);
    pixso.ui.postMessage({
      type: "migration-result",
      status: "success",
      message,
      transferResult
    });
  } catch (error) {
    postError(error);
  }
}

async function resolveNewComponent(candidateName) {
  const registryItem = COMPONENT_REGISTRY[candidateName];
  const key = getRegistryKey(registryItem);
  const importType = getRegistryImportType(registryItem);

  if (key) {
    if (importType === "componentSet") {
      const componentSet = await pixso.importComponentSetByKeyAsync(key);
      const variant = getFirstComponentFromSet(componentSet);
      if (!variant) {
        throw new Error(`Component set "${candidateName}" импортирован, но внутри не найден variant-компонент.`);
      }
      return variant;
    }

    return await pixso.importComponentByKeyAsync(key);
  }

  const localComponent = await findLocalComponentByName(candidateName);
  if (localComponent) {
    return localComponent;
  }

  throw new Error(
    `Для "${candidateName}" не указан key, и компонент не найден в текущем файле. ` +
    "Добавь key в component-registry.json или импортируй компонент в текущий Pixso-файл."
  );
}

function createSuggestionFrame(oldNode, instance, candidateName) {
  const parent = canAppendChildren(oldNode.parent) ? oldNode.parent : pixso.currentPage;
  const frame = pixso.createFrame();

  frame.name = `Migration suggestion: ${candidateName}`;
  frame.x = getNodeX(oldNode) + getNodeWidth(oldNode) + SUGGESTION_GAP;
  frame.y = getNodeY(oldNode);
  try {
    frame.fills = [];
  } catch (error) {
    console.warn("Cannot clear suggestion frame fills", error);
  }

  parent.appendChild(frame);
  frame.appendChild(instance);

  instance.x = 0;
  instance.y = 0;

  const width = Math.max(1, getNodeWidth(instance));
  const height = Math.max(1, getNodeHeight(instance));
  if (typeof frame.resize === "function") {
    frame.resize(width, height);
  }

  return frame;
}

async function transferTextContent(sourceNode, targetNode) {
  const sourceTexts = await collectTextNodes(sourceNode);
  const targetTexts = await collectTextNodes(targetNode);
  const total = sourceTexts.length;
  const pairs = Math.min(sourceTexts.length, targetTexts.length);
  let applied = 0;

  for (let index = 0; index < pairs; index += 1) {
    const sourceText = sourceTexts[index];
    const targetText = targetTexts[index];
    const characters = sourceText.characters || "";

    try {
      await loadFontForTextNode(targetText);
      targetText.characters = characters;
      applied += 1;
    } catch (error) {
      // Some component instances can block text overrides. Keep the migration going.
      console.warn(`Cannot transfer text "${characters}"`, error);
    }
  }

  return {
    total,
    targetTotal: targetTexts.length,
    applied,
    skipped: Math.max(0, total - applied)
  };
}

async function collectTextNodes(node) {
  const nodes = [];

  if (node && node.type === "TEXT") {
    nodes.push(node);
  }

  if (node && typeof node.findAllAsync === "function") {
    const descendants = await node.findAllAsync();
    descendants.forEach((child) => {
      if (child.type === "TEXT") {
        nodes.push(child);
      }
    });
  }

  return nodes;
}

async function loadFontForTextNode(textNode) {
  if (!textNode || !textNode.fontName || isMixedValue(textNode.fontName)) {
    return;
  }

  await pixso.loadFontAsync(textNode.fontName);
}

async function findLocalComponentByName(candidateName) {
  const directMatch = await findLocalComponentNode(candidateName, true);
  if (directMatch) {
    return directMatch;
  }

  return await findLocalComponentNode(candidateName, false);
}

async function findLocalComponentNode(candidateName, exactOnly) {
  const normalizedCandidate = normalizeName(candidateName);
  const pages = pixso.root && pixso.root.children ? pixso.root.children : [pixso.currentPage];

  for (const page of pages) {
    if (!page || typeof page.findAllAsync !== "function") {
      continue;
    }

    const nodes = await page.findAllAsync();
    const components = nodes.filter((node) => node.type === "COMPONENT" || node.type === "COMPONENT_SET");

    for (const component of components) {
      const normalizedName = normalizeName(component.name);
      const isMatch = exactOnly
        ? normalizedName === normalizedCandidate
        : normalizedName.includes(normalizedCandidate) || normalizedCandidate.includes(normalizedName);

      if (isMatch) {
        if (component.type === "COMPONENT") {
          return component;
        }

        const variant = getFirstComponentFromSet(component);
        if (variant) {
          return variant;
        }
      }
    }
  }

  return null;
}

function getFirstComponentFromSet(componentSet) {
  if (!componentSet || !componentSet.children) {
    return null;
  }

  return componentSet.children.find((child) => child.type === "COMPONENT") || null;
}

function getMigrationCandidates(oldName) {
  return (MIGRATION_MAP[oldName] || []).filter(Boolean);
}

function serializeCandidate(candidateName) {
  const registryItem = COMPONENT_REGISTRY[candidateName];
  const key = getRegistryKey(registryItem);

  return {
    name: candidateName,
    hasKey: Boolean(key),
    importType: getRegistryImportType(registryItem)
  };
}

function buildRegistrySummary() {
  return Object.fromEntries(
    Object.keys(COMPONENT_REGISTRY).map((candidateName) => [candidateName, serializeCandidate(candidateName)])
  );
}

function getNodeNameCandidates(node) {
  const names = [];

  if (node && node.name) {
    names.push(node.name);
  }

  if (node && node.mainComponent && node.mainComponent.name) {
    names.push(node.mainComponent.name);
  }

  if (node && node.type === "INSTANCE" && node.mainComponent && node.mainComponent.parent) {
    names.push(node.mainComponent.parent.name);
  }

  return unique(names.flatMap((name) => [name, stripVariantSuffix(name)]).filter(Boolean));
}

function matchOldComponentName(selectedNames) {
  const oldNames = Object.keys(MIGRATION_MAP);
  const normalizedMap = new Map(oldNames.map((name) => [normalizeName(name), name]));

  for (const selectedName of selectedNames) {
    const exactMatch = MIGRATION_MAP[selectedName] ? selectedName : null;
    if (exactMatch) {
      return exactMatch;
    }

    const normalizedMatch = normalizedMap.get(normalizeName(selectedName));
    if (normalizedMatch) {
      return normalizedMatch;
    }
  }

  for (const selectedName of selectedNames) {
    const normalizedSelected = normalizeName(selectedName);
    const fuzzyMatch = oldNames.find((oldName) => {
      const normalizedOld = normalizeName(oldName);
      return normalizedSelected.includes(normalizedOld) || normalizedOld.includes(normalizedSelected);
    });

    if (fuzzyMatch) {
      return fuzzyMatch;
    }
  }

  return null;
}

function serializeNode(node) {
  return {
    id: node.id,
    name: node.name,
    type: node.type,
    width: getNodeWidth(node),
    height: getNodeHeight(node)
  };
}

function getRegistryKey(registryItem) {
  if (!registryItem) {
    return "";
  }

  if (typeof registryItem === "string") {
    return registryItem.trim();
  }

  return typeof registryItem.key === "string" ? registryItem.key.trim() : "";
}

function getRegistryImportType(registryItem) {
  if (!registryItem || typeof registryItem !== "object") {
    return "component";
  }

  return registryItem.importType === "componentSet" ? "componentSet" : "component";
}

function normalizeName(name) {
  return String(name || "")
    .replace(/\s+/g, " ")
    .replace(/[._-]+/g, " ")
    .trim()
    .toLowerCase();
}

function stripVariantSuffix(name) {
  return String(name || "")
    .split("/")
    .map((part) => part.trim())
    .filter(Boolean)[0] || "";
}

function unique(items) {
  return Array.from(new Set(items));
}

function canAppendChildren(node) {
  return Boolean(node && typeof node.appendChild === "function");
}

function getNodeX(node) {
  return typeof node.x === "number" ? node.x : 0;
}

function getNodeY(node) {
  return typeof node.y === "number" ? node.y : 0;
}

function getNodeWidth(node) {
  return typeof node.width === "number" ? node.width : 1;
}

function getNodeHeight(node) {
  return typeof node.height === "number" ? node.height : 1;
}

function isMixedValue(value) {
  return typeof pixso !== "undefined" && value === pixso.mixed;
}

function postError(error) {
  const message = error && error.message ? error.message : String(error);
  pixso.notify(message, { error: true });
  pixso.ui.postMessage({
    type: "migration-result",
    status: "error",
    message
  });
}
