import Client from "./client";

export const dynamicParams = false;

export function generateStaticParams() {
  return [{level: "0"}, {level: "1"}, {level: "2"}, {level: "3"}, {level: "4"}, {level: "5"}];
}

export default function Page() {
  return <Client />;
}
