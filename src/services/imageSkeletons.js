const IMAGE_STATE_ATTRIBUTE = "data-image-state";
const IMAGE_EXCLUSION_SELECTOR = ".listening-home-card img";

function updateImageState(image, forceLoading = false) {
  if (!(image instanceof HTMLImageElement)) return;

  if (image.closest(IMAGE_EXCLUSION_SELECTOR)) {
    image.removeAttribute(IMAGE_STATE_ATTRIBUTE);
    return;
  }

  if (!image.hasAttribute("src") && !image.hasAttribute("srcset")) {
    image.removeAttribute(IMAGE_STATE_ATTRIBUTE);
    return;
  }

  if (forceLoading || !image.complete) {
    image.setAttribute(IMAGE_STATE_ATTRIBUTE, "loading");
    return;
  }

  image.setAttribute(
    IMAGE_STATE_ATTRIBUTE,
    image.naturalWidth > 0 ? "loaded" : "error",
  );
}

function scanImages(node) {
  if (!(node instanceof Element)) return;

  if (node instanceof HTMLImageElement) {
    updateImageState(node);
    return;
  }

  node.querySelectorAll("img").forEach((image) => updateImageState(image));
}

export function observeImageSkeletons() {
  const handleImageEvent = (event) => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement)) return;

    if (image.closest(IMAGE_EXCLUSION_SELECTOR)) {
      image.removeAttribute(IMAGE_STATE_ATTRIBUTE);
      return;
    }

    image.setAttribute(
      IMAGE_STATE_ATTRIBUTE,
      event.type === "load" ? "loaded" : "error",
    );
  };

  document.addEventListener("load", handleImageEvent, true);
  document.addEventListener("error", handleImageEvent, true);

  const observer = new MutationObserver((records) => {
    records.forEach((record) => {
      if (record.type === "attributes") {
        updateImageState(record.target, true);
        return;
      }

      record.addedNodes.forEach(scanImages);
    });
  });

  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["src", "srcset"],
    childList: true,
    subtree: true,
  });
  scanImages(document.documentElement);

  return () => {
    document.removeEventListener("load", handleImageEvent, true);
    document.removeEventListener("error", handleImageEvent, true);
    observer.disconnect();
  };
}
