namespace OrderFlow.Domain.Enums;

public enum TableArea
{
    Interna = 1,
    Externa = 2
}

public enum OrderStatus
{
    Recebido = 1,
    EmPreparo = 2,
    Pronto = 3,
    Finalizado = 4,
    Cancelado = 5
}

public enum PaymentStatus
{
    Pendente = 1,
    Pago = 2
}

public enum PaymentMethod
{
    Pix = 1,
    Dinheiro = 2,
    Debito = 3,
    Credito = 4
}

public enum ConsumptionType
{
    ComerNaHora = 1,
    ParaLevar = 2
}
