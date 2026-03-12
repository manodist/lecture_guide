import React from 'react';

interface A4SectionProps {
    title: string;
    children: React.ReactNode;
}

const A4Section: React.FC<A4SectionProps> = ({ title, children }) => {
    return (
        <section className="mb-[6mm]">
            <h3 className="text-[14pt] font-[900] text-slate-800 border-l-[4px] border-indigo-500 pl-[3mm] mb-[4mm] uppercase tracking-wide">
                {title}
            </h3>
            {children}
        </section>
    );
};

export default A4Section;
