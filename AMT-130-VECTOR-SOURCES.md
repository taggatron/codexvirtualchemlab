# Creating AMT-130: science and teaching scope

Checked 31 October 2026. Practical ID: `aaq-amt130-vector`; scene key: `amt130vector`.

This is a conceptual companion to the AMT-130 clinical-trial activity. It is a classroom simulation of genetic engineering and evidence interpretation, not the proprietary production process, a laboratory protocol or a complete clinical release assessment.

## Terminology and mechanism

- AMT-130 uses **adeno-associated virus type 5 (AAV5)**. AAV and adenovirus are different viruses. The practical corrects the requested term without depicting adenovirus engineering.
- The intended cargo is **DNA encoding an artificial microRNA**, rather than free microRNA alone. After delivery, cellular expression and processing generate the RNA-silencing molecule.
- The therapeutic concept acts on HTT messenger RNA and can lower production of both normal and mutant huntingtin. It does not repair the inherited HTT DNA change or demonstrate a cure.
- The neuronal animation is a **reference mechanism** for correctly made vector. A fictional batch held for quality concerns remains held; its particles are not represented as a patient treatment.

Primary source: [uniQure AMT-130 trial explanation](https://www.uniqure.com/programs-pipeline/phase-1-2-clinical-trial-of-amt-130). This sponsor explanation describes the vector and gene encoding microRNA, and explains non-selective normal/mutant huntingtin lowering. [Evers et al., 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC6127509/) is original preclinical research supporting the DNA-to-miRNA-to-HTT-mRNA mechanism. Animal findings are not presented as clinical outcomes.

## Production representation

The activity separates the roles of cargo, expression controls, capsid, producer cells and separation. The producer-cell animation is schematic and shows supporting functions supplied separately from the delivery cassette. The product is a non-replicating delivery vector; the model does not imply that viral replication machinery is delivered to neurons.

[uniQure’s platform overview](https://www.uniqure.com/science-innovation/aav-platform) identifies a modular cassette/capsid approach, AAV5 for Huntington’s disease, and manufacturing based on insect cells and baculoviruses. This supports the conceptual insect-cell illustration. No cell-line protocol, sequences, promoter identity, cloning method, reagent quantities, process settings or production optimisation is inferred from that overview. Assembly movements represent molecular roles rather than physically opening and refilling an existing virion.

## Fictional quality evidence

`aaq-vector-model.js` defines three qualitative teaching batches: complete evidence, identity mismatch and impurity signal. Each has four evidence cards: identity, purity, packaged DNA and biological activity. The two imperfect batches deliberately pass other categories, requiring students to explain why those results do not cancel a separate concern. A structural cargo check does not prove cargo identity; a functional signal does not establish clinical benefit.

These cards and their observations are entirely invented. “Continue teaching model” means only that all four fictional cards support the next classroom activity. It is not approval for real production, clinical use or batch release. No actual AMT-130 assays, specifications or acceptance thresholds are reproduced. Real assessments include additional tests and controls absent here.

[FDA’s January 2020 gene-therapy CMC guidance](https://www.fda.gov/regulatory-information/search-fda-guidance-documents/chemistry-manufacturing-and-control-cmc-information-human-gene-therapy-investigational-new-drug) supplies the general distinction between identity, purity, quality and biological potency. The four-card exercise is an educational simplification of these separate evidence categories, not a regulatory checklist.

## Curriculum mapping

Main mapping: **F172 Genetics, 4.1 Gene therapy and 4.2.1 Genetic engineering**, printed page **65** (PDF page index 64), in [OCR Human Biology specification version 8, October 2026](https://www.ocr.org.uk/Images/697578-specification-cambridge-advanced-national-in-human-biology.pdf). These sections cover vectors, gene-therapy mechanisms, benefits/challenges and recombinant DNA concepts. Linked contexts are F176 brain biology and F177 drug development. The activity is original supporting teaching material, not an OCR named required practical or an NEA set assignment.

No claim about current approval status, clinical effectiveness or manufacturing readiness is made. The linked clinical-trial practical handles research design separately.
