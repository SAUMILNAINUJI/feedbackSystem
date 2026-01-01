#include <stdio.h>
#include <stdlib.h>

int main(int argc, char *argv[])
{
    if (argc < 2)
    {
        printf("0");
        return 0;
    }

    double sum = 0;
    int count = argc - 1;

    for (int i = 1; i < argc; i++)
    {
        sum += atof(argv[i]); // convert argument (string) to double
    }

    double avg = sum / count;
    printf("%.2f", avg); // print average with 2 decimals
    return 0;
}
