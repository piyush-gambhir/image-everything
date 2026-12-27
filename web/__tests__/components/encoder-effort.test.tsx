import { choose } from "../choose"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import * as React from "react"
import { describe, expect, it } from "vitest"

import {
  OptionControls,
  type OptionValues,
} from "@/components/tool-workspace/option-controls"
import { cloneToolDefaults, getToolById } from "@/lib/tools/manifest"

describe("encoder effort", () => {
  it.each(["compress", "convert"] as const)(
    "sends %s effort only when the user picks one",
    async (toolId) => {
      const user = userEvent.setup()
      let latest: OptionValues = {}
      render(<Harness toolId={toolId} onValue={(value) => (latest = value)} />)
      const format = screen.getByLabelText("Output format")

      await choose(user, format, "webp")
      expect(screen.getByLabelText("Encoder effort")).toHaveValue("4")
      await choose(user, format, "avif")
      expect(screen.getByText("Automatic")).toBeInTheDocument()
      expect(latest).not.toHaveProperty("effort")

      const effort = screen.getByRole("spinbutton", {
        name: "Encoder effort exact value",
      })
      await user.type(effort, "4")
      expect(latest).toHaveProperty("effort", 4)
      await user.clear(effort)
      expect(latest).not.toHaveProperty("effort")
    }
  )
})

function Harness({
  toolId,
  onValue,
}: {
  toolId: "compress" | "convert"
  onValue: (value: OptionValues) => void
}) {
  const tool = getToolById(toolId)!
  const [value, setValue] = React.useState(() => cloneToolDefaults(tool))
  return (
    <OptionControls
      controls={tool.controls}
      value={value}
      fallbackValue={tool.defaults}
      onChange={(next) => {
        setValue(next)
        onValue(next)
      }}
    />
  )
}
