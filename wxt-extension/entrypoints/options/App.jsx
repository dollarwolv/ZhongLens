import FirefoxAnalytics from "./FirefoxAnalytics";
import { browser } from "wxt/browser";
import {
  Field,
  FieldGroup,
  FieldTitle,
  FieldDescription,
  FieldSeparator,
  FieldLabel,
} from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import Colorful from "@uiw/react-color-colorful";

import { useEffect, useState } from "react";

import ShortcutRecorder from "./ShortcutRecorder";

function App() {
  const [hydrated, setHydrated] = useState(false);
  const [settings, setSettings] = useState({});

  const triggerOcrInfo = {
    title: "Trigger OCR",
    description:
      "The shortcut that opens the image recognition overlay and starts recognizing Chinese Characters on the screen.",
    settingsVarName: "openOCRShortcut",
    standardKeyCombination: ["ctrl", "o"],
  };

  const closeOcrInfo = {
    title: "Close OCR",
    description: "The shortcut that closes the image recognition overlay.",
    settingsVarName: "closeOCRShortcut",
    standardKeyCombination: ["ctrl", "l"],
  };

  const triggerCropInfo = {
    title: "Trigger Crop Overlay",
    description:
      "The shortcut that triggers the overlay to adjust the cropping region.",
    settingsVarName: "openCropShortcut",
    standardKeyCombination: ["ctrl", "u"],
  };

  const closeCropInfo = {
    title: "Close Crop Overlay",
    description:
      "The shortcut that closes the overlay to adjust the cropping region.",
    settingsVarName: "closeCropShortcut",
    standardKeyCombination: ["ctrl", "i"],
  };

  async function loadSettings() {
    const settingsFromStorage = await browser.storage.sync.get(null);
    setSettings(settingsFromStorage);
    setHydrated(true);
  }

  useEffect(() => {
    loadSettings();
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const timeout = setTimeout(() => {
      chrome.storage.sync.set(settings);
    }, 500);

    return () => clearTimeout(timeout);
  }, [hydrated, settings]);

  // The popup can close immediately after a click. Save these switches now
  // instead of waiting for the color picker's delayed save.
  function setDictionaryOption(key, value) {
    setSettings((current) => ({ ...current, [key]: value }));
    void chrome.storage.sync.set({ [key]: value });
  }

  const dictionaryEnabled = settings.dictionaryEnabled ?? true;

  if (!hydrated) {
    return <div className="w-100 p-4 text-center text-sm">Loading...</div>;
  }

  return (
    <div className="w-100 p-4">
      <h1 className="mt-4 w-full text-center text-3xl font-bold">Settings</h1>
      {import.meta.env.FIREFOX && <FirefoxAnalytics />}
      <section>
        <h2 className="mt-8 mb-4 text-3xl">Dictionary</h2>
        <FieldGroup className="gap-4">
          <Field>
            <div className="flex items-center gap-3">
              <Switch
                id="dictionary"
                checked={dictionaryEnabled}
                onCheckedChange={(value) =>
                  setDictionaryOption("dictionaryEnabled", value)
                }
              />
              <FieldLabel htmlFor="dictionary">Built-in dictionary</FieldLabel>
            </div>
            <FieldDescription>
              Hover over the first character of a word to see Pinyin and English
              definitions. Turn this off to use another dictionary extension.
            </FieldDescription>
          </Field>
          <Field>
            <div className="flex items-center gap-3">
              <Switch
                id="shift-hover"
                disabled={!dictionaryEnabled}
                checked={settings.shiftHoverEnabled ?? true}
                onCheckedChange={(value) =>
                  setDictionaryOption("shiftHoverEnabled", value)
                }
              />
              <FieldLabel htmlFor="shift-hover">Shift + hover</FieldLabel>
            </div>
            <FieldDescription>
              Hold Shift and hover over a word to look it up. Release Shift to
              close. Turn this off to use only your scan shortcut or Capture
              Tab.
            </FieldDescription>
          </Field>
          <Field>
            <div className="flex items-center gap-3">
              <Switch
                id="cantonese"
                disabled={!dictionaryEnabled}
                checked={settings.cantoneseEnabled ?? false}
                onCheckedChange={(value) =>
                  setDictionaryOption("cantoneseEnabled", value)
                }
              />
              <FieldLabel htmlFor="cantonese">Show Cantonese</FieldLabel>
            </div>
            <FieldDescription>
              Add Jyutping readings and Cantonese vocabulary where available.
            </FieldDescription>
          </Field>
          <p className="text-muted-foreground text-xs leading-5">
            <a
              className="underline"
              target="_blank"
              rel="noreferrer"
              href="https://www.mdbg.net/chinese/dictionary?page=cc-cedict"
            >
              CC-CEDICT
            </a>{" "}
            (CC BY-SA 4.0) and{" "}
            <a
              className="underline"
              target="_blank"
              rel="noreferrer"
              href="https://cantonese.org/download.html"
            >
              CC-Canto and readings
            </a>{" "}
            by Pleco (CC BY-SA 3.0).
          </p>
          <FieldSeparator />
        </FieldGroup>
      </section>
      <div>
        <h1 className="mt-8 mb-4 text-3xl">Appearance</h1>
        <FieldGroup className="mt-2">
          <Field>
            <FieldTitle>Overlay Text Color</FieldTitle>
            <Colorful
              color={settings.captionTextColor}
              onChange={(color) =>
                setSettings({ ...settings, captionTextColor: color.hex })
              }
            />
          </Field>
          <FieldSeparator />
          <Field orientation="vertical" className="">
            <div className="flex gap-3">
              <Switch
                id="enable-caption-background"
                checked={settings.captionBgEnabled}
                onCheckedChange={() =>
                  setSettings({
                    ...settings,
                    captionBgEnabled: !settings.captionBgEnabled,
                  })
                }
                name="enable-caption-background"
              />
              <FieldLabel htmlFor="enable-caption-background">
                Enable Caption Background
              </FieldLabel>
            </div>
          </Field>
          <FieldSeparator />
          <Field orientation="vertical" className="">
            <div className="flex gap-3">
              <Switch
                id="hide-overlay-toolbar"
                checked={Boolean(settings.overlayToolbarHidden)}
                onCheckedChange={(checked) =>
                  setSettings({
                    ...settings,
                    overlayToolbarHidden: checked,
                  })
                }
                name="hide-overlay-toolbar"
              />
              <FieldLabel htmlFor="hide-overlay-toolbar">
                Hide overlay toolbar
              </FieldLabel>
            </div>
            <FieldDescription>
              Start the OCR overlay with the control pill collapsed into a small
              reopen button.
            </FieldDescription>
          </Field>
          <FieldSeparator />
        </FieldGroup>
      </div>
      <div>
        <h1 className="mt-8 mb-4 text-3xl">Keyboard Shortcuts</h1>
        <FieldGroup className="mt-2">
          <ShortcutRecorder
            settings={settings}
            setSettings={setSettings}
            info={triggerOcrInfo}
          />
          <FieldSeparator />
          <ShortcutRecorder
            settings={settings}
            setSettings={setSettings}
            info={closeOcrInfo}
          />
          <FieldSeparator />
          <ShortcutRecorder
            settings={settings}
            setSettings={setSettings}
            info={triggerCropInfo}
          />
          <FieldSeparator />
          <ShortcutRecorder
            settings={settings}
            setSettings={setSettings}
            info={closeCropInfo}
          />
          <FieldSeparator />
        </FieldGroup>
      </div>
    </div>
  );
}

export default App;
