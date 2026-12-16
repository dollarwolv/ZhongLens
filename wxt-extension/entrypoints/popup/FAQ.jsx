import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import faqContent from "./faq.json";

export default function FAQ() {
  return (
    <div className="flex w-120 flex-col gap-3 p-4">
      <Button asChild variant="ghost" size="sm" className="w-fit px-2">
        <Link to="/">
          <ArrowLeft />
          Back
        </Link>
      </Button>

      <Card className="shadow-sm">
        <CardHeader className="space-y-2">
          <CardTitle className="text-2xl">{faqContent.title}</CardTitle>
          <CardDescription>{faqContent.description}</CardDescription>
        </CardHeader>
        <CardContent>
          <Accordion
            type="single"
            collapsible
            className="rounded-lg border px-3"
          >
            {faqContent.items.map((item) => (
              <AccordionItem key={item.id} value={item.id}>
                <AccordionTrigger>{item.question}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground leading-6">
                  {item.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </CardContent>
      </Card>
    </div>
  );
}
