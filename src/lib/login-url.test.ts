import { expect, test } from "vitest";
import { loginUrl, safeNext } from "./login-url";

test.each([
  ["/doi-tac", "/doi-tac"],
  ["/doi-tac/the/moi?x=1", "/doi-tac/the/moi?x=1"],
  ["https://xau.example/doi-tac", "/doi-tac"],
  ["//xau.example/doi-tac", "/doi-tac"],
  ["/\\xau.example", "/doi-tac"],
  ["/doi-tac/../quan-tri", "/doi-tac"],
  ["/doi-tac-gia", "/doi-tac"],
  ["javascript:alert(1)", "/doi-tac"],
  [["/doi-tac/ho-so"], "/doi-tac"],
  [undefined, "/doi-tac"],
])("safeNext(%j) -> %s", (input, expected) => {
  expect(safeNext(input)).toBe(expected);
});

test("link đăng nhập mang theo trang cần quay lại", () => {
  expect(loginUrl("/doi-tac")).toBe("/dang-nhap");
  expect(loginUrl("/doi-tac/ho-so?a=1&b=2")).toBe("/dang-nhap?next=%2Fdoi-tac%2Fho-so%3Fa%3D1%26b%3D2");
});
