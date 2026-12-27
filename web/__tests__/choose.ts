import { screen } from "@testing-library/react"
import type userEvent from "@testing-library/user-event"

export async function choose(
  user: ReturnType<typeof userEvent.setup>,
  trigger: HTMLElement,
  value: string
) {
  await user.click(trigger)
  const item = screen
    .getAllByRole("option")
    .find((option) => option.dataset.value === value)
  if (!item) throw new Error("Missing option " + value)
  await user.click(item)
}
