using System;
using System.IO;

// Native Windows launcher for a synthetic JDK module listing. Never runs a jar.
internal static class FakeJavaProbe
{
    public static int Main(string[] args)
    {
        if (args.Length != 2 || args[0] != "--list-modules" || args[1] != "-XX:-UsePerfData")
            return 2;
        string bin = AppDomain.CurrentDomain.BaseDirectory;
        File.AppendAllText(Path.Combine(bin, "java-probes.log"), "probe\n");
        Console.WriteLine("java.base@21.0.0\njdk.compiler@21.0.0");
        return 0;
    }
}
