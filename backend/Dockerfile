FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY OrderFlow.slnx ./
COPY OrderFlow.Domain/OrderFlow.Domain.csproj OrderFlow.Domain/
COPY OrderFlow.Application/OrderFlow.Application.csproj OrderFlow.Application/
COPY OrderFlow.Infrastructure/OrderFlow.Infrastructure.csproj OrderFlow.Infrastructure/
COPY OrderFlow.API/OrderFlow.API.csproj OrderFlow.API/
RUN dotnet restore OrderFlow.API/OrderFlow.API.csproj

COPY . .
RUN dotnet publish OrderFlow.API/OrderFlow.API.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish .
ENV ASPNETCORE_ENVIRONMENT=Production
EXPOSE 8080
ENTRYPOINT ["dotnet", "OrderFlow.API.dll"]
