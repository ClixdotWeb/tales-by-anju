import type { Metadata } from "next";
import { PageHero } from "@/components/ui";
import Gallery from "@/components/Gallery";
import { Reveal } from "@/components/Reveal";

export const metadata: Metadata = { title: "Gallery", description: "Moments from the Tales by Anju bookshop: signings, storytime, new arrivals and readers' shelves." };

export default function GalleryPage() {
  return (
    <>
      <PageHero title="Gallery" eyebrow="Life on our shelves" crumbs={[{ label: "Gallery" }]}>
        Signings, storytime Saturdays, packing days and readers&apos; shelves from around the world.
      </PageHero>
      <section className="section container">
        <Reveal><Gallery /></Reveal>
      </section>
    </>
  );
}
