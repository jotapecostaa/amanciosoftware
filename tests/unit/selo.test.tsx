/**
 * Selo de confiabilidade: sempre texto + ícone (legível sem cor).
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Selo } from "../../src/components/Selo";

afterEach(cleanup);

describe("Selo", () => {
  it.each([
    ["confirmado", "Confirmado"],
    ["estimado", "Estimado"],
    ["conferir", "Conferir"],
  ] as const)("status %s mostra '%s' com ícone", (status, texto) => {
    const { container } = render(<Selo status={status} />);
    expect(screen.getByText(texto)).toBeTruthy();
    expect(container.querySelector("svg")).not.toBeNull();
  });

  it("estimado de confiança baixa mostra a confiança", () => {
    render(<Selo status="estimado" confianca="baixa" />);
    expect(screen.getByText(/Estimado · baixa/)).toBeTruthy();
  });

  it("valor digitado pela pessoa aparece como 'Editado'", () => {
    render(<Selo status="confirmado" manual />);
    expect(screen.getByText("Editado")).toBeTruthy();
  });
});
